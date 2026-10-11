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
  source?: "photon";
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
