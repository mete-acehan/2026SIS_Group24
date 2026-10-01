import { SYDNEY_HUBS, type MeetingHub } from "../data/sydneyHubs";
import { haversineDistanceKm } from "../geo/distance";
import type { Coordinates } from "../../types/location";

export const DEFAULT_CANDIDATE_LIMIT = 6;

// Shortlists hubs by straight-line distance before the (slower) travel-time
// lookups. Ranking by worst-case + average distance favours hubs that are
// central to the whole group rather than close to just a few members.
export function generateCandidates(
  origins: Coordinates[],
  limit = DEFAULT_CANDIDATE_LIMIT,
  hubs: MeetingHub[] = SYDNEY_HUBS,
): MeetingHub[] {
  if (origins.length === 0) {
    return [];
  }

  return hubs
    .map((hub) => {
      const distances = origins.map((origin) =>
        haversineDistanceKm(origin, hub.coordinates),
      );
      const maxDistance = Math.max(...distances);
      const averageDistance =
        distances.reduce((total, distance) => total + distance, 0) / distances.length;

      return { hub, shortlistCost: maxDistance + averageDistance };
    })
    .sort((a, b) => a.shortlistCost - b.shortlistCost)
    .slice(0, limit)
    .map(({ hub }) => hub);
}
