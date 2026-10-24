export type Coordinates = {
  latitude: number;
  longitude: number;
};

export type LocationInput = {
  query: string;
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

export type ReverseGeocodeRequest = {
  coordinates: Coordinates;
};

export type ReverseGeocodeResponse = {
  result: GeocodedLocation | null;
};
