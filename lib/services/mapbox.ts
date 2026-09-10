import type {
  GeocodedLocation,
  GeocodeRequest,
  GeocodeResponse,
} from "../../types/location";

const MAPBOX_FORWARD_GEOCODING_URL =
  "https://api.mapbox.com/search/geocode/v6/forward";
const DEFAULT_GEOCODE_LIMIT = 5;

type MapboxGeocodingResponse = {
  features?: MapboxFeature[];
};

type MapboxFeature = {
  id?: string;
  geometry?: {
    type?: string;
    coordinates?: unknown;
  };
  properties?: {
    mapbox_id?: string;
    full_address?: string;
    name?: string;
    name_preferred?: string;
    place_formatted?: string;
  };
};

export class MapboxConfigurationError extends Error {
  constructor() {
    super("MAPBOX_ACCESS_TOKEN is not configured.");
    this.name = "MapboxConfigurationError";
  }
}

export class MapboxRequestError extends Error {
  constructor(public readonly status: number) {
    super(`Mapbox geocoding request failed with status ${status}.`);
    this.name = "MapboxRequestError";
  }
}

export async function geocodeLocation(
  request: GeocodeRequest,
  accessToken = process.env.MAPBOX_ACCESS_TOKEN,
): Promise<GeocodeResponse> {
  if (!accessToken) {
    throw new MapboxConfigurationError();
  }

  const url = buildForwardGeocodingUrl(request, accessToken);
  const response = await fetch(url, {
    headers: {
      Accept: "application/json",
    },
  });

  if (!response.ok) {
    throw new MapboxRequestError(response.status);
  }

  const data = (await response.json()) as MapboxGeocodingResponse;

  return {
    results: normalizeMapboxFeatures(data.features ?? []),
  };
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

function normalizeMapboxFeatures(features: MapboxFeature[]): GeocodedLocation[] {
  return features.flatMap((feature) => {
    const coordinates = normalizeCoordinates(feature.geometry?.coordinates);

    if (!coordinates) {
      return [];
    }

    return [
      {
        label: getFeatureLabel(feature),
        coordinates,
        source: "mapbox",
        sourceId: feature.properties?.mapbox_id ?? feature.id,
      },
    ];
  });
}

function normalizeCoordinates(value: unknown): GeocodedLocation["coordinates"] | null {
  if (!Array.isArray(value) || value.length < 2) {
    return null;
  }

  const [longitude, latitude] = value;

  if (
    typeof latitude !== "number" ||
    !Number.isFinite(latitude) ||
    typeof longitude !== "number" ||
    !Number.isFinite(longitude)
  ) {
    return null;
  }

  return {
    latitude,
    longitude,
  };
}

function getFeatureLabel(feature: MapboxFeature): string {
  const properties = feature.properties;

  if (!properties) {
    return "Unknown location";
  }

  if (properties.full_address) {
    return properties.full_address;
  }

  const label = [properties.name_preferred ?? properties.name, properties.place_formatted]
    .filter(Boolean)
    .join(", ");

  return label || "Unknown location";
}
