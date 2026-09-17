const VALHALLA_URL =
  process.env.VALHALLA_URL ?? "http://localhost:8002";

export interface Location {
  lat: number;
  lon: number;
}

// Travel modes supported by the local Valhalla routing service
export type ValhallaCosting =
  | "auto"
  | "bicycle"
  | "pedestrian";

// Units available for route and matrix distance results
export type DistanceUnits =
  | "kilometers"
  | "miles";

// Input required to calculate a route through multiple locations
export interface RouteRequest {
  locations: Location[];
  costing?: ValhallaCosting;
  units?: DistanceUnits;
}

// Compares participant locations with possible meeting locations
export interface MatrixRequest {
  sources: Location[];
  targets: Location[];
  costing?: ValhallaCosting;
  units?: DistanceUnits;
}

// Stores the travel time and distance from every source to every target
export interface MatrixResponse {
  sources_to_targets: {
    durations: Array<Array<number | null>>;
    distances: Array<Array<number | null>>;
  };
  units: DistanceUnits;
  algorithm?: string;
}

// Requests a travel-time matrix from Valhalla for midpoint comparison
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
  });

  const text = await response.text();

  if (!response.ok) {
    throw new Error(
      `Valhalla returned ${response.status}: ${text}`
    );
  }

  return JSON.parse(text);
}

export async function getTravelTimeMatrix(
  request: MatrixRequest
): Promise<MatrixResponse> {

  // A matrix requires at least one participant and one candidate location
  if (request.sources.length === 0) {
    throw new Error("At least one source is required.");
  }

  if (request.targets.length === 0) {
    throw new Error("At least one target is required.");
  }

  // Send all source and target coordinates to Valhalla in one request
  const response = await fetch(
    `${VALHALLA_URL}/sources_to_targets`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        sources: request.sources,
        targets: request.targets,
        costing: request.costing ?? "auto",
        units: request.units ?? "kilometers",
      }),
      cache: "no-store",
    }
  );

  // Read the response as text so Valhalla error details can also be reported
  const text = await response.text();

  if (!response.ok) {
    throw new Error(
      `Valhalla returned ${response.status}: ${text}`
    );
  }
  
  // Convert the successful Valhalla response into the expected matrix structure
  return JSON.parse(text) as MatrixResponse;
}