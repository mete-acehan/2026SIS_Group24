import type {
  GeocodedLocation,
  GeocodeRequest,
  GeocodeResponse,
} from "../../types/location";

const PHOTON_SEARCH_URL = "https://photon.komoot.io/api/";
const DEFAULT_GEOCODE_LIMIT = 5;
const REQUEST_TIMEOUT_MS = 8_000;

export class PhotonRequestError extends Error {
  constructor(message: string, public readonly status?: number) {
    super(message);
    this.name = "PhotonRequestError";
  }
}

export async function geocodeLocation(
  request: GeocodeRequest,
): Promise<GeocodeResponse> {
  const url = new URL(PHOTON_SEARCH_URL);
  url.searchParams.set("q", request.query);
  url.searchParams.set("limit", String(request.limit ?? DEFAULT_GEOCODE_LIMIT));
  if (request.proximity) {
    url.searchParams.set("lat", String(request.proximity.latitude));
    url.searchParams.set("lon", String(request.proximity.longitude));
  }

  let response: Response;
  try {
    response = await fetch(url, {
      headers: {
        Accept: "application/geo+json, application/json",
        "User-Agent": "Convene meeting planner",
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      cache: "no-store",
    });
  } catch (error) {
    throw new PhotonRequestError(
      error instanceof Error && error.name === "TimeoutError"
        ? "Photon geocoding request timed out."
        : "Photon geocoding service could not be reached.",
    );
  }

  if (!response.ok) {
    throw new PhotonRequestError(
      `Photon geocoding request failed with status ${response.status}.`,
      response.status,
    );
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new PhotonRequestError("Photon returned an invalid response.");
  }

  if (!isRecord(payload) || !Array.isArray(payload.features)) {
    throw new PhotonRequestError("Photon returned an invalid result set.");
  }
  return {
    results: payload.features.flatMap(normalizePhotonFeature),
  };
}

function normalizePhotonFeature(value: unknown): GeocodedLocation[] {
  if (!isRecord(value) || !isRecord(value.geometry) || !isRecord(value.properties)) {
    return [];
  }
  const coordinates = normalizeCoordinates(value.geometry.coordinates);
  const properties = value.properties;
  if (!coordinates) return [];

  const label = formatPhotonLabel(properties);
  if (!label) return [];
  const sourceId =
    typeof properties.osm_type === "string" && typeof properties.osm_id === "number"
      ? `${properties.osm_type}/${properties.osm_id}`
      : undefined;

  return [{
    label,
    coordinates,
    source: "photon",
    ...(sourceId ? { sourceId } : {}),
  }];
}

function formatPhotonLabel(properties: Record<string, unknown>): string {
  const name = getString(properties.name);
  const address = [
    getString(properties.housenumber),
    getString(properties.street),
    getString(properties.postcode),
    getString(properties.suburb),
    getString(properties.city) ?? getString(properties.locality),
    getString(properties.district),
    getString(properties.county),
    getString(properties.state),
    getString(properties.country),
  ].filter((value): value is string => value !== undefined);

  const distinctAddress = address.filter(
    (value, index) => address.findIndex((part) => part.toLowerCase() === value.toLowerCase()) === index,
  );
  const formattedAddress = distinctAddress.join(", ");
  if (!name) return formattedAddress;
  if (!formattedAddress || name.toLowerCase() === formattedAddress.toLowerCase()) return name;
  return `${name}, ${formattedAddress}`;
}

function getString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : undefined;
}

function normalizeCoordinates(value: unknown): GeocodedLocation["coordinates"] | null {
  if (
    !Array.isArray(value) ||
    typeof value[0] !== "number" ||
    !Number.isFinite(value[0]) ||
    value[0] < -180 ||
    value[0] > 180 ||
    typeof value[1] !== "number" ||
    !Number.isFinite(value[1]) ||
    value[1] < -90 ||
    value[1] > 90
  ) {
    return null;
  }
  return { longitude: value[0], latitude: value[1] };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
