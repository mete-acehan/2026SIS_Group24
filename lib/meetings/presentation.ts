import type {
  MeetingCandidateData,
  MeetingData,
  MeetingParticipantData,
} from "./client";
import type {
  PrototypeParticipant,
  Recommendation,
} from "@/types/prototype";

export function presentParticipant(
  participant: MeetingParticipantData,
): PrototypeParticipant {
  return {
    id: participant.id,
    name: participant.name,
    initials: participant.name
      .split(/\s+/)
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase(),
    avatarClass: "bg-blue-100 text-blue-700",
    origin: participant.approximateLocation ? "Approximate location" : "Location not shared",
    coordinates: participant.approximateLocation,
    status: participant.responseStatus === "responded" ? "submitted" : "waiting",
  };
}

export function presentRecommendation(
  candidate: MeetingCandidateData,
  meeting: MeetingData["meeting"],
  respondedCount: number,
): Recommendation {
  const scheduled = new Date(candidate.scheduledStartsAt);
  const ends = new Date(scheduled.getTime() + meeting.durationMinutes * 60_000);
  const dateFormat = new Intl.DateTimeFormat(undefined, {
    weekday: "long",
  });
  const dayLabel = dateFormat.format(scheduled);
  const dateLabel = new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "long",
  }).format(scheduled);
  const timeFormat = new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
  const venueTags = candidate.venue.tags;
  const address = [
    venueTags["addr:street"],
    venueTags["addr:housenumber"],
    venueTags["addr:suburb"],
  ].filter((part): part is string => typeof part === "string").join(" ");

  return {
    id: candidate.id,
    venueId: candidate.venue.id,
    rank: candidate.rank,
    name: candidate.venue.name,
    address: address || candidate.venue.category,
    dayLabel,
    dateLabel,
    startTime: timeFormat.format(scheduled),
    endTime: timeFormat.format(ends),
    score: candidate.fairnessScore,
    averageTravelMinutes: Math.round(candidate.averageTravelMinutes),
    longestTravelMinutes: Math.round(candidate.longestTravelMinutes),
    availabilityLabel: `${candidate.availableParticipantIds.length} of ${respondedCount} respondents available`,
    allAvailable: candidate.availableParticipantIds.length === respondedCount,
    scheduledStartsAt: candidate.scheduledStartsAt,
    availableParticipantIds: candidate.availableParticipantIds,
    votes: candidate.votes,
    tags: [
      candidate.venue.wheelchairAccessible ? "Wheelchair accessible" : "",
      candidate.venue.budgetFriendly ? "Budget-friendly" : "",
      candidate.venue.openingHours
        ? "Opening hours available"
        : "Opening hours not listed — verify",
    ].filter(Boolean),
    coordinates: candidate.venue.location,
    journeys: candidate.travelByMember.map((journey) => ({
      participantId: journey.participantId,
      origin: "Approximate location",
      transport: journey.transportMode,
      minutes: journey.durationMinutes,
    })),
    scoreFactors: [],
  };
}

export function groupRecommendationsByVenue(
  recommendations: Recommendation[],
): Recommendation[][] {
  const groups = new Map<string, Recommendation[]>();
  for (const recommendation of recommendations) {
    const group = groups.get(recommendation.venueId) ?? [];
    group.push(recommendation);
    groups.set(recommendation.venueId, group);
  }
  return [...groups.values()].map((group) =>
    group.sort(
      (first, second) =>
        Date.parse(first.scheduledStartsAt) - Date.parse(second.scheduledStartsAt),
    ),
  );
}
