import type { Coordinates } from "@/types/location";
import type { MeetingData } from "./client";
 
export type MockWithdrawalUpdate = {
  meetingId: string;
  withdrawnMemberName: string;
  remainingMembers: Array<{
    id: string;
    name: string;
    coordinates: Coordinates | null;
  }>;
  midpoint: Coordinates | null;
  venueRecommendations: Array<{
    id: string;
    name: string;
    coordinates: Coordinates;
  }>;
  cancelled: boolean;
};
 
export function createMockWithdrawalUpdate(
  meeting: MeetingData,
  withdrawnParticipantId: string,
): MockWithdrawalUpdate {
  const withdrawnParticipant = meeting.participants.find(
    (participant) => participant.id === withdrawnParticipantId,
  );
  if (!withdrawnParticipant) {
    throw new Error("The withdrawing member could not be found in the meeting.");
  }
 
  const remainingMembers = meeting.participants
    .filter((participant) => participant.id !== withdrawnParticipantId)
    .map((participant) => ({
      id: participant.id,
      name: participant.name,
      coordinates: participant.approximateLocation,
    }));
  const cancelled = remainingMembers.length === 1;
 
  if (cancelled) {
    return {
      meetingId: meeting.meeting.id,
      withdrawnMemberName: withdrawnParticipant.name,
      remainingMembers,
      midpoint: null,
      venueRecommendations: [],
      cancelled: true,
    };
  }
 
  const locatedMembers = remainingMembers.flatMap((member) =>
    member.coordinates ? [member.coordinates] : [],
  );
  const midpoint =
    locatedMembers.length > 0
      ? locatedMembers.reduce(
          (center, coordinates) => ({
            latitude: center.latitude + coordinates.latitude / locatedMembers.length,
            longitude: center.longitude + coordinates.longitude / locatedMembers.length,
          }),
          { latitude: 0, longitude: 0 },
        )
      : meeting.recommendations.find(
          (recommendation) => recommendation.id === meeting.meeting.finalCandidateId,
        )?.venue.location ?? null;
  const venueOffsets = [
    { latitude: 0.002, longitude: -0.002 },
    { latitude: -0.002, longitude: 0.002 },
    { latitude: 0.003, longitude: 0.003 },
  ];
  const venueRecommendations = midpoint
    ? venueOffsets.map((offset, index) => ({
        id: `mock-withdrawal-venue-${index + 1}`,
        name: `Mock venue option ${index + 1}`,
        coordinates: {
          latitude: midpoint.latitude + offset.latitude,
          longitude: midpoint.longitude + offset.longitude,
        },
      }))
    : [];
 
  return {
    meetingId: meeting.meeting.id,
    withdrawnMemberName: withdrawnParticipant.name,
    remainingMembers,
    midpoint,
    venueRecommendations,
    cancelled: false,
  };
}