import type { GeocodedLocation, LocationInput } from "./location";
import type { TransportMode } from "./travel";

export type ParticipantInput = {
  name: string;
  location: LocationInput;
  transportMode?: TransportMode;
};

export type ParticipantLocation = {
  name: string;
  location: GeocodedLocation;
  transportMode?: TransportMode;
};
