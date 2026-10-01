import { generateCandidates } from "../optimisation/candidateGenerate";
import { compareTravelScores, scoreTravelTimes } from "../optimisation/scoring";
import { geocodeLocation } from "./mapbox";
import { getTravelEstimates, type TravelLeg } from "./travelTime";
import type { Coordinates } from "../../types/location";
import type {
  MeetingPointCandidate,
  MidpointRequest,
  MidpointResponse,
} from "../../types/midpoint";
import type { ParticipantInput, ParticipantLocation } from "../../types/participant";

// Bias geocoding towards Sydney CBD.
const SYDNEY_PROXIMITY: Coordinates = { latitude: -33.8688, longitude: 151.2093 };

export class LocationNotFoundError extends Error {
  constructor(public readonly participantIndex: number) {
    super(`No location found for participant ${participantIndex}.`);
    this.name = "LocationNotFoundError";
  }
}

export class NoCandidatesError extends Error {
  constructor() {
    super("No candidate meeting points could be generated.");
    this.name = "NoCandidatesError";
  }
}

export async function findMeetingPoints(
  request: MidpointRequest,
): Promise<MidpointResponse> {
  const { preferences } = request;
  const participants = await resolveParticipantLocations(request.participants);
  const candidates = generateCandidates(
    participants.map((participant) => participant.location.coordinates),
  );

  if (candidates.length === 0) {
    throw new NoCandidatesError();
  }

  const legs: TravelLeg[] = candidates.flatMap((candidate) =>
    participants.map((participant) => ({
      origin: participant.location.coordinates,
      destination: candidate.coordinates,
      mode: participant.transportMode ?? preferences.transportMode,
    })),
  );
  const departAt = preferences.dateTime ? new Date(preferences.dateTime) : new Date();
  const estimates = await getTravelEstimates(legs, departAt);

  const ranked = candidates
    .map((candidate, candidateIndex) => {
      const travelEstimates = estimates.slice(
        candidateIndex * participants.length,
        (candidateIndex + 1) * participants.length,
      );
      const score = scoreTravelTimes(
        travelEstimates.map((estimate) => estimate.durationMinutes),
        { maxTravelMinutes: preferences.maxTravelMinutes },
      );
      const meetingPoint: MeetingPointCandidate = {
        name: candidate.name,
        location: {
          label: candidate.name,
          coordinates: candidate.coordinates,
          sourceId: candidate.id,
        },
        fairnessScore: score.meetScore,
        travelEstimates,
        travelStats: score.stats,
      };

      return { meetingPoint, score };
    })
    .sort((a, b) => compareTravelScores(a.score, b.score))
    .map(({ meetingPoint }) => meetingPoint);

  return {
    participants,
    recommendation: ranked[0],
    alternatives: ranked.slice(1),
  };
}

async function resolveParticipantLocations(
  participants: ParticipantInput[],
): Promise<ParticipantLocation[]> {
  return Promise.all(
    participants.map(async (participant, index) => {
      const { query, coordinates } = participant.location;

      if (coordinates) {
        return {
          name: participant.name,
          location: { label: query, coordinates },
          transportMode: participant.transportMode,
        };
      }

      const { results } = await geocodeLocation({
        query,
        limit: 1,
        proximity: SYDNEY_PROXIMITY,
      });

      if (results.length === 0) {
        throw new LocationNotFoundError(index);
      }

      return {
        name: participant.name,
        location: results[0],
        transportMode: participant.transportMode,
      };
    }),
  );
}
