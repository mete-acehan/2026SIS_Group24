import type {
  GeocodedLocation,
  GeocodeRequest,
  GeocodeResponse,
  ReverseGeocodeRequest,
  ReverseGeocodeResponse,
} from "../../types/location";

const MAPBOX_FORWARD_GEOCODING_URL =
  "https://api.mapbox.com/search/geocode/v6/forward";
const MAPBOX_REVERSE_GEOCODING_URL =
  "https://api.mapbox.com/search/geocode/v6/reverse";
const DEFAULT_GEOCODE_LIMIT = 5;
const GEOCODE_TIMEOUT_MS = 10_000;
const AUSTRALIA_COUNTRY_CODE = "au";
// A practical NSW search area. The rectangle includes the ACT and small border areas.
const NSW_SEARCH_BBOX = "140.9993,-37.505,153.638,-28.157";

type GeocodeOperation = "forward" | "reverse";

export class MapboxConfigurationError extends Error {
  constructor() {
    super("MAPBOX_ACCESS_TOKEN is not configured.");
    this.name = "MapboxConfigurationError";
  }
}

export class MapboxRequestError extends Error {
  constructor(
    public readonly operation: GeocodeOperation,
    public readonly status?: number,
  ) {
    super("Mapbox geocoding request failed.");
    this.name = "MapboxRequestError";
  }
}

export async function geocodeLocation(
  request: GeocodeRequest,
  accessToken = process.env.MAPBOX_ACCESS_TOKEN,
): Promise<GeocodeResponse> {
  if (!accessToken?.trim()) {
    throw new MapboxConfigurationError();
  }

  const results = await requestFeatures(
    buildForwardGeocodingUrl(request, accessToken),
    "forward",
  );

  return { results };
}

export async function reverseGeocodeLocation(
  request: ReverseGeocodeRequest,
  accessToken = process.env.MAPBOX_ACCESS_TOKEN,
): Promise<ReverseGeocodeResponse> {
  if (!accessToken?.trim()) {
    throw new MapboxConfigurationError();
  }

  const results = await requestFeatures(
    buildReverseGeocodingUrl(request, accessToken),
    "reverse",
  );

  return { result: results[0] ?? null };
}

async function requestFeatures(
  url: string,
  operation: GeocodeOperation,
): Promise<GeocodedLocation[]> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), GEOCODE_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: controller.signal,
      cache: "no-store",
    });

    if (!response.ok) {
      throw new MapboxRequestError(operation, response.status);
    }

    const data: unknown = await response.json();
    if (!isObject(data) || data.type !== "FeatureCollection" || !Array.isArray(data.features)) {
      throw new MapboxRequestError(operation);
    }

    return data.features.map((feature) => normalizeFeature(feature, operation));
  } catch (error) {
    if (error instanceof MapboxRequestError) throw error;
    throw new MapboxRequestError(operation);
  } finally {
    clearTimeout(timeout);
  }
}

function buildForwardGeocodingUrl(
  request: GeocodeRequest,
  accessToken: string,
): string {
  const url = new URL(MAPBOX_FORWARD_GEOCODING_URL);
  url.searchParams.set("q", request.query);
  url.searchParams.set("access_token", accessToken);
  url.searchParams.set("limit", String(request.limit ?? DEFAULT_GEOCODE_LIMIT));
  url.searchParams.set("country", AUSTRALIA_COUNTRY_CODE);
  url.searchParams.set("bbox", NSW_SEARCH_BBOX);
  url.searchParams.set("autocomplete", "false");
  url.searchParams.set("permanent", "false");

  if (request.proximity) {
    url.searchParams.set(
      "proximity",
      `${request.proximity.longitude},${request.proximity.latitude}`,
    );
  }

  return url.toString();
}

function buildReverseGeocodingUrl(
  request: ReverseGeocodeRequest,
  accessToken: string,
): string {
  const url = new URL(MAPBOX_REVERSE_GEOCODING_URL);
  url.searchParams.set("longitude", String(request.coordinates.longitude));
  url.searchParams.set("latitude", String(request.coordinates.latitude));
  url.searchParams.set("access_token", accessToken);
  url.searchParams.set("country", AUSTRALIA_COUNTRY_CODE);
  url.searchParams.set("permanent", "false");
  return url.toString();
}

function normalizeFeature(
  value: unknown,
  operation: GeocodeOperation,
): GeocodedLocation {
  if (!isObject(value) || value.type !== "Feature" || !isObject(value.geometry) ||
      value.geometry.type !== "Point" || !Array.isArray(value.geometry.coordinates) ||
      value.geometry.coordinates.length !== 2 || !isObject(value.properties)) {
    throw new MapboxRequestError(operation);
  }
  const [longitude, latitude] = value.geometry.coordinates;
  if (typeof latitude !== "number" || !Number.isFinite(latitude) || Math.abs(latitude) > 90 ||
      typeof longitude !== "number" || !Number.isFinite(longitude) || Math.abs(longitude) > 180) {
    throw new MapboxRequestError(operation);
  }
  const properties = value.properties;
  for (const key of ["mapbox_id", "full_address", "name", "name_preferred", "place_formatted"]) {
    if (properties[key] !== undefined && typeof properties[key] !== "string") {
      throw new MapboxRequestError(operation);
    }
  }
  if (value.id !== undefined && typeof value.id !== "string") {
    throw new MapboxRequestError(operation);
  }
  const label = nonEmptyString(properties.full_address) ||
    [nonEmptyString(properties.name_preferred) || nonEmptyString(properties.name),
      nonEmptyString(properties.place_formatted)].filter(Boolean).join(", ");
  if (!label) throw new MapboxRequestError(operation);
  const result: GeocodedLocation = { label, coordinates: { latitude, longitude }, source: "mapbox" };
  const sourceId = nonEmptyString(properties.mapbox_id) || nonEmptyString(value.id);
  if (sourceId) result.sourceId = sourceId;
  return result;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function nonEmptyString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}
