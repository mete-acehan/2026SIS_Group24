import type { Coordinates } from "./location";

export type TransportMode =
  | "public_transport"
  | "walking"
  | "driving"
  | "cycling";

export type TravelEstimate = {
  origin: Coordinates;
  destination: Coordinates;
  mode: TransportMode;
  durationMinutes: number;
  distanceMeters?: number;
};
