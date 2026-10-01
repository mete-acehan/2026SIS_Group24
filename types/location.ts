export type Coordinates = {
  latitude: number;
  longitude: number;
};

export type LocationInput = {
  query: string;
  // Pre-resolved coordinates skip geocoding; `query` is then used as the label.
  coordinates?: Coordinates;
};

export type GeocodedLocation = {
  label: string;
  coordinates: Coordinates;
  source?: "mapbox";
  sourceId?: string;
};

export type GeocodeRequest = {
  query: string;
  proximity?: Coordinates;
  limit?: number;
};

export type GeocodeResponse = {
  results: GeocodedLocation[];
};
