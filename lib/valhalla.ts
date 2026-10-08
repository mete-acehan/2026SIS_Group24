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
}

export async function getRoute(request: RouteRequest) {
  const response = await fetch(`${VALHALLA_URL}/route`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      locations: request.locations,
      costing: request.costing ?? "auto",
      units: request.units ?? "kilometers",
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });

  const text = await response.text();

  if (!response.ok) {
    throw new Error(
      `Valhalla returned ${response.status}: ${text}`
    );
  }

  return JSON.parse(text);
}