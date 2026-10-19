import { ApiError, type Coordinates, type TransportMode } from "./shared";
import tzLookup from "tz-lookup";

export type MatrixLeg = {
  durationMinutes: number;
  distanceMeters: number;
};

export function valhallaDateTime(timestamp: number, location: Coordinates): string {
  if (!Number.isFinite(timestamp)) throw new ApiError("A valid route departure time is required.", 400);

  const timeZone = tzLookup(location.latitude, location.longitude);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(timestamp));
  const part = (type: Intl.DateTimeFormatPartTypes) => {
    const value = parts.find((item) => item.type === type)?.value;
    if (value === undefined) throw new ApiError("Could not format the route departure time.", 500);
    return value;
  };
  return `${part("year")}-${part("month")}-${part("day")}T${part("hour")}:${part("minute")}`;
}

export function valhallaCosting(mode: TransportMode): string {
  switch (mode) {
    case "walking":
      return "pedestrian";
    case "driving":
      return "auto";
    case "cycling":
      return "bicycle";
    case "public_transport":
      return "multimodal";
  }
}

export async function getTravelMatrix(
  sources: Coordinates[],
  targets: Coordinates[],
  mode: TransportMode,
  departureAt?: number,
): Promise<Array<Array<MatrixLeg | null>>> {
  const valhallaUrl = process.env.VALHALLA_URL;
  if (!valhallaUrl) throw new ApiError("Routing service is not configured.", 503);

  if (mode === "public_transport") {
    if (departureAt === undefined) {
      throw new ApiError("A departure time is required for public-transport routing.", 400);
    }
    return getMultimodalTravelMatrix(valhallaUrl, sources, targets, departureAt);
  }

  let response: Response;
  try {
    response = await fetch(`${valhallaUrl.replace(/\/$/, "")}/sources_to_targets`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sources: sources.map(({ latitude, longitude }) => ({ lat: latitude, lon: longitude })),
        targets: targets.map(({ latitude, longitude }) => ({ lat: latitude, lon: longitude })),
        costing: valhallaCosting(mode),
        units: "kilometers",
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new ApiError("Routing service could not be reached.", 502);
  }

  if (!response.ok) {
    throw new ApiError("Routing service could not calculate travel times.", 502);
  }

  const data: unknown = await response.json();
  if (
    typeof data !== "object" ||
    data === null ||
    !("sources_to_targets" in data) ||
    !Array.isArray(data.sources_to_targets)
  ) {
    throw new ApiError("Routing service returned an invalid matrix.", 502);
  }

  const matrix: Array<Array<MatrixLeg | null>> = [];
  for (const row of data.sources_to_targets) {
    if (!Array.isArray(row)) throw new ApiError("Routing service returned an invalid matrix.", 502);
    matrix.push(
      row.map((cell) => {
        if (
          typeof cell !== "object" ||
          cell === null ||
          !("time" in cell) ||
          !("distance" in cell) ||
          typeof cell.time !== "number" ||
          typeof cell.distance !== "number" ||
          !Number.isFinite(cell.time) ||
          !Number.isFinite(cell.distance) ||
          cell.time < 0 ||
          cell.distance < 0
        ) {
          return null;
        }
        return {
          durationMinutes: cell.time / 60,
          distanceMeters: cell.distance * 1000,
        };
      }),
    );
  }

  if (
    matrix.length !== sources.length ||
    matrix.some((row) => row.length !== targets.length)
  ) {
    throw new ApiError("Routing service returned an incomplete matrix.", 502);
  }
  return matrix;
}

async function getMultimodalTravelMatrix(
  valhallaUrl: string,
  sources: Coordinates[],
  targets: Coordinates[],
  departureAt: number,
): Promise<Array<Array<MatrixLeg | null>>> {
  const matrix: Array<Array<MatrixLeg | null>> = Array.from(
    { length: sources.length },
    () => Array<MatrixLeg | null>(targets.length).fill(null),
  );
  const routePairs = sources.flatMap((_, sourceIndex) =>
    targets.map((__, targetIndex) => ({ sourceIndex, targetIndex })),
  );
  let nextPairIndex = 0;

  const worker = async () => {
    while (nextPairIndex < routePairs.length) {
      const { sourceIndex, targetIndex } = routePairs[nextPairIndex++];
      matrix[sourceIndex][targetIndex] = await getMultimodalRoute(
        valhallaUrl,
        sources[sourceIndex],
        targets[targetIndex],
        departureAt,
      );
    }
  };

  await Promise.all(
    Array.from({ length: Math.min(6, routePairs.length) }, () => worker()),
  );
  return matrix;
}

async function getMultimodalRoute(
  valhallaUrl: string,
  source: Coordinates,
  target: Coordinates,
  departureAt: number,
): Promise<MatrixLeg | null> {
  let response: Response;
  try {
    response = await fetch(`${valhallaUrl.replace(/\/$/, "")}/route`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        locations: [
          { lat: source.latitude, lon: source.longitude },
          { lat: target.latitude, lon: target.longitude },
        ],
        costing: "multimodal",
        units: "kilometers",
        date_time: {
          type: 1,
          value: valhallaDateTime(departureAt, source),
        },
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new ApiError("Routing service could not be reached.", 502);
  }

  const text = await response.text();
  if (!response.ok) {
    let errorCode: unknown;
    try {
      const error: unknown = JSON.parse(text);
      if (typeof error === "object" && error !== null && "error_code" in error) {
        errorCode = error.error_code;
      }
    } catch {
      throw new ApiError("Routing service returned an invalid error response.", 502);
    }
    if (errorCode === 170 || errorCode === 171 || errorCode === 172) return null;
    throw new ApiError("Routing service could not calculate public-transport travel times.", 502);
  }

  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new ApiError("Routing service returned an invalid route.", 502);
  }
  if (
    typeof data !== "object" ||
    data === null ||
    !("trip" in data) ||
    typeof data.trip !== "object" ||
    data.trip === null ||
    !("summary" in data.trip) ||
    typeof data.trip.summary !== "object" ||
    data.trip.summary === null ||
    !("time" in data.trip.summary) ||
    !("length" in data.trip.summary) ||
    typeof data.trip.summary.time !== "number" ||
    typeof data.trip.summary.length !== "number" ||
    !Number.isFinite(data.trip.summary.time) ||
    !Number.isFinite(data.trip.summary.length) ||
    data.trip.summary.time < 0 ||
    data.trip.summary.length < 0
  ) {
    throw new ApiError("Routing service returned an invalid route.", 502);
  }

  return {
    durationMinutes: data.trip.summary.time / 60,
    distanceMeters: data.trip.summary.length * 1000,
  };
}
