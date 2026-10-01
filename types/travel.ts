import type { Coordinates } from "./location";

export type TransportMode =
  | "public_transport"
  | "walking"
  | "driving"
  | "cycling";

export type TravelEstimateSource = "tfnsw" | "estimate";

export type TravelEstimate = {
  origin: Coordinates;
  destination: Coordinates;
  mode: TransportMode;
  durationMinutes: number;
  distanceMeters?: number;
  source: TravelEstimateSource;
};

export type TravelStats = {
  averageMinutes: number;
  maxMinutes: number;
  minMinutes: number;
  rangeMinutes: number;
  standardDeviationMinutes: number;
};
