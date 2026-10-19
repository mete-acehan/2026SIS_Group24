import { ApiError, type Coordinates } from "./meetings/shared";
import { valhallaDateTime } from "./meetings/valhalla-matrix";

const VALHALLA_URL =
  process.env.VALHALLA_URL ?? "http://localhost:8002";

export interface Location {
  lat: number;
  lon: number;
}

export interface RouteRequest {
  locations: Location[];
  costing?: "auto" | "bicycle" | "pedestrian" | "multimodal";
  units?: "kilometers" | "miles";
  departureAt?: number;
}

export async function getRoute(request: RouteRequest): Promise<unknown> {
  const costing = request.costing ?? "auto";
  const body = {
    locations: request.locations,
    costing,
    units: request.units ?? "kilometers",
    ...(costing === "multimodal"
      ? {
          date_time:
            request.departureAt === undefined
              ? { type: 0 }
              : {
                  type: 1,
                  value: valhallaDateTime(request.departureAt, {
                    latitude: request.locations[0].lat,
                    longitude: request.locations[0].lon,
                  } satisfies Coordinates),
                },
        }
      : {}),
};

  let response: Response;
  try {
    response = await fetch(`${VALHALLA_URL}/route`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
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
    if (errorCode === 170 || errorCode === 171 || errorCode === 172) {
      throw new ApiError("No route is available for these locations and travel mode.", 422);
    }
    throw new ApiError("Routing service could not calculate this route.", 502);
  }

  try {
    return JSON.parse(text);
  } catch {
    throw new ApiError("Routing service returned an invalid route.", 502);
  }
}