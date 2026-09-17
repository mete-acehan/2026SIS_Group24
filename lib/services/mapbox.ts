import type {
  GeocodedLocation,
  GeocodeRequest,
  GeocodeResponse,
} from "../../types/location";

const MAPBOX_FORWARD_GEOCODING_URL =
  "https://api.mapbox.com/search/geocode/v6/forward";
const DEFAULT_GEOCODE_LIMIT = 5;

const GEOCODE_TIMEOUT_MS = 10_000;

export class MapboxConfigurationError extends Error {
  constructor() {
    super("MAPBOX_ACCESS_TOKEN is not configured.");
    this.name = "MapboxConfigurationError";
  }
}

export class MapboxRequestError extends Error {
  constructor(public readonly status?: number) {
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

  const url = buildForwardGeocodingUrl(request, accessToken);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), GEOCODE_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: controller.signal,
      cache: "no-store",
    });

    if (!response.ok) {
      throw new MapboxRequestError(response.status);
    }

    const data: unknown = await response.json();
    if (!isObject(data) || data.type !== "FeatureCollection" || !Array.isArray(data.features)) {
      throw new MapboxRequestError();
    }

    return { results: data.features.map(normalizeFeature) };
  } catch (error) {
    if (error instanceof MapboxRequestError) throw error;
    throw new MapboxRequestError();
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

  if (request.proximity) {
    url.searchParams.set(
      "proximity",
      `${request.proximity.longitude},${request.proximity.latitude}`,
    );
  }

  return url.toString();
}

function normalizeFeature(value: unknown): GeocodedLocation {
  if (!isObject(value) || value.type !== "Feature" || !isObject(value.geometry) ||
      value.geometry.type !== "Point" || !Array.isArray(value.geometry.coordinates) ||
      value.geometry.coordinates.length !== 2 || !isObject(value.properties)) {
    throw new MapboxRequestError();
  }
  const [longitude, latitude] = value.geometry.coordinates;
  if (typeof latitude !== "number" || !Number.isFinite(latitude) || Math.abs(latitude) > 90 ||
      typeof longitude !== "number" || !Number.isFinite(longitude) || Math.abs(longitude) > 180) {
    throw new MapboxRequestError();
  }
  const properties = value.properties;
  for (const key of ["mapbox_id", "full_address", "name", "name_preferred", "place_formatted"]) {
    if (properties[key] !== undefined && typeof properties[key] !== "string") {
      throw new MapboxRequestError();
    }
  }
  if (value.id !== undefined && typeof value.id !== "string") throw new MapboxRequestError();
  const label = nonEmptyString(properties.full_address) ||
    [nonEmptyString(properties.name_preferred) || nonEmptyString(properties.name),
      nonEmptyString(properties.place_formatted)].filter(Boolean).join(", ");
  if (!label) throw new MapboxRequestError();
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
