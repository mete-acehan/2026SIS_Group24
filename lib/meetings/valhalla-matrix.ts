import { ApiError, type Coordinates, type TransportMode } from "./shared";

export type MatrixLeg = {
  durationMinutes: number;
  distanceMeters: number;
};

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
): Promise<Array<Array<MatrixLeg | null>>> {
  const valhallaUrl = process.env.VALHALLA_URL;
  if (!valhallaUrl) throw new ApiError("Routing service is not configured.", 503);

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
