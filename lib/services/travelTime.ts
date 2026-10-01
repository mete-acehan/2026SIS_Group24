import { haversineDistanceKm } from "../geo/distance";
import { getPublicTransportJourney, isTfnswConfigured } from "./tfnsw";
import type { Coordinates } from "../../types/location";
import type { TransportMode, TravelEstimate } from "../../types/travel";

// Keeps us under the TfNSW free-tier rate limit (5 requests/second).
const TFNSW_CONCURRENCY = 4;

type EstimateProfile = {
  speedKmh: number;
  // Fixed time for walking to stops, waiting, parking, etc.
  overheadMinutes: number;
  // Real routes are longer than the straight line between two points.
  detourFactor: number;
};

const ESTIMATE_PROFILES: Record<TransportMode, EstimateProfile> = {
  walking: { speedKmh: 4.8, overheadMinutes: 0, detourFactor: 1.3 },
  cycling: { speedKmh: 15, overheadMinutes: 2, detourFactor: 1.3 },
  driving: { speedKmh: 30, overheadMinutes: 5, detourFactor: 1.4 },
  public_transport: { speedKmh: 30, overheadMinutes: 8, detourFactor: 1.3 },
};

export type TravelLeg = {
  origin: Coordinates;
  destination: Coordinates;
  mode: TransportMode;
};

// Resolves every leg, using live TfNSW journeys for public transport when an
// API key is configured and a distance-based estimate otherwise. Results are
// returned in the same order as `legs`.
export async function getTravelEstimates(
  legs: TravelLeg[],
  departAt: Date,
): Promise<TravelEstimate[]> {
  const useTfnsw = isTfnswConfigured();
  let failedLookups = 0;

  const estimates = await mapWithConcurrency(legs, TFNSW_CONCURRENCY, async (leg) => {
    if (!useTfnsw || leg.mode !== "public_transport") {
      return estimateTravel(leg);
    }

    try {
      const journey = await getPublicTransportJourney(
        leg.origin,
        leg.destination,
        departAt,
      );

      if (journey) {
        return { ...leg, ...journey, source: "tfnsw" as const };
      }
    } catch {
      failedLookups += 1;
    }

    return estimateTravel(leg);
  });

  if (failedLookups > 0) {
    console.warn(
      `TfNSW lookups failed for ${failedLookups} of ${legs.length} legs; used estimates instead.`,
    );
  }

  return estimates;
}

export function estimateTravel(leg: TravelLeg): TravelEstimate {
  const profile = ESTIMATE_PROFILES[leg.mode];
  const routeDistanceKm =
    haversineDistanceKm(leg.origin, leg.destination) * profile.detourFactor;
  const minutes = (routeDistanceKm / profile.speedKmh) * 60 + profile.overheadMinutes;

  return {
    ...leg,
    durationMinutes: Math.max(1, Math.round(minutes)),
    distanceMeters: Math.round(routeDistanceKm * 1000),
    source: "estimate",
  };
}

async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  mapper: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIndex = 0;

  async function worker() {
    while (nextIndex < items.length) {
      const index = nextIndex;
      nextIndex += 1;
      results[index] = await mapper(items[index]);
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, worker),
  );

  return results;
}
