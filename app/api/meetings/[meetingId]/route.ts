import {
  authorizeMeeting,
} from "../../../../lib/meetings/capabilities";
import {
  apiErrorResponse,
  getAdminClient,
  isRecord,
} from "../../../../lib/meetings/shared";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ meetingId: string }> },
) {
  try {
    const { meetingId } = await params;
    const capability = await authorizeMeeting(request, meetingId);
    const admin = getAdminClient();

    const [meetingResult, participantsResult, candidatesResult, availabilityResult] = await Promise.all([
      admin
        .from("meetings")
        .select(
          "id, title, purpose, custom_purpose, starts_at, ends_at, availability_starts_at, availability_ends_at, duration_minutes, transport_mode, max_travel_minutes, preferences, status, final_candidate_id, created_at",
        )
        .eq("id", meetingId)
        .maybeSingle(),
      admin
        .from("meeting_participants")
        .select(
          "id, display_name, organizer, status, approximate_latitude, approximate_longitude, exact_latitude, exact_longitude, transport_mode, preferences, responded_at",
        )
        .eq("meeting_id", meetingId)
        .order("created_at"),
      admin
        .from("meeting_candidates")
        .select(
          "id, venue_osm_type, venue_osm_id, venue, rank, fairness_score, average_travel_minutes, longest_travel_minutes, travel_by_member, scheduled_starts_at",
        )
        .eq("meeting_id", meetingId)
        .order("rank"),
      admin
        .from("meeting_availability")
        .select("participant_id, slot_starts_at")
        .eq("meeting_id", meetingId)
        .order("slot_starts_at"),
    ]);

    if (
      meetingResult.error ||
      participantsResult.error ||
      candidatesResult.error ||
      availabilityResult.error
    ) {
      throw new Error("Supabase database request failed.");
    }
    const availabilityByParticipant = new Map<string, string[]>();
    for (const slot of availabilityResult.data ?? []) {
      const memberSlots = availabilityByParticipant.get(slot.participant_id) ?? [];
      memberSlots.push(slot.slot_starts_at);
      availabilityByParticipant.set(slot.participant_id, memberSlots);
    }
    if (!meetingResult.data) {
      return Response.json({ error: "Meeting not found." }, { status: 404 });
    }

    const candidates = candidatesResult.data ?? [];
    const candidateIds = candidates.map((candidate) => candidate.id);
    const votesResult = candidateIds.length
      ? await admin
          .from("meeting_votes")
          .select("participant_id, candidate_id")
          .eq("meeting_id", meetingId)
      : { data: [], error: null };

    if (votesResult.error) throw new Error("Supabase database request failed.");
    const votesByCandidate = new Map<string, string[]>();
    const voteByParticipant = new Map<string, string>();
    for (const vote of votesResult.data ?? []) {
      const memberVotes = votesByCandidate.get(vote.candidate_id) ?? [];
      memberVotes.push(vote.participant_id);
      votesByCandidate.set(vote.candidate_id, memberVotes);
      voteByParticipant.set(vote.participant_id, vote.candidate_id);
    }

    const participants = (participantsResult.data ?? []).map((participant) => ({
      id: participant.id,
      name: participant.display_name,
      organizer: participant.organizer,
      responseStatus: participant.status,
      approximateLocation:
        participant.approximate_latitude === null ||
        participant.approximate_longitude === null
          ? null
          : {
              latitude: participant.approximate_latitude,
              longitude: participant.approximate_longitude,
            },
      exactLocation:
        capability.kind === "participant" &&
        capability.participantId === participant.id &&
        participant.exact_latitude !== null &&
        participant.exact_longitude !== null
          ? {
              latitude: participant.exact_latitude,
              longitude: participant.exact_longitude,
            }
          : null,
      transportMode: participant.transport_mode,
      preferences: participant.preferences,
      respondedAt: participant.responded_at,
      votedCandidateId: voteByParticipant.get(participant.id) ?? null,
      availability: availabilityByParticipant.get(participant.id) ?? [],
    }));

    const meeting = meetingResult.data;
    return Response.json({
      meeting: {
        id: meeting.id,
        title: meeting.title,
        purpose: meeting.purpose,
        customPurpose: meeting.custom_purpose,
        startsAt: meeting.starts_at,
        endsAt: meeting.ends_at,
        availabilityStartsAt: meeting.availability_starts_at,
        availabilityEndsAt: meeting.availability_ends_at,
        durationMinutes: meeting.duration_minutes,
        transportMode: meeting.transport_mode,
        maxTravelMinutes: meeting.max_travel_minutes,
        preferences: meeting.preferences,
        status: meeting.status,
        finalCandidateId: meeting.final_candidate_id,
        createdAt: meeting.created_at,
      },
      responses: {
        total: participants.length,
        responded: participants.filter((participant) => participant.responseStatus === "responded")
          .length,
        waiting: participants.filter((participant) => participant.responseStatus === "invited")
          .length,
      },
      currentParticipantId:
        capability.kind === "participant" ? capability.participantId : null,
      participants,
      recommendations: candidates.map((candidate) => {
        if (!isRecord(candidate.venue) || !isRecord(candidate.venue.location)) {
          throw new Error("Stored venue recommendation is invalid.");
        }
        const storedAvailableIds = candidate.venue.availableParticipantIds;
        const availableParticipantIds =
          Array.isArray(storedAvailableIds) &&
          storedAvailableIds.every((participantId) => typeof participantId === "string")
            ? storedAvailableIds
            : Array.isArray(candidate.travel_by_member)
              ? candidate.travel_by_member.flatMap((member) =>
                  isRecord(member) && typeof member.participantId === "string"
                    ? [member.participantId]
                    : [],
                )
              : [];
        const venue = { ...candidate.venue };
        delete venue.availableParticipantIds;
        return {
          id: candidate.id,
          rank: candidate.rank,
          fairnessScore: candidate.fairness_score,
          averageTravelMinutes: candidate.average_travel_minutes,
          longestTravelMinutes: candidate.longest_travel_minutes,
          availableParticipantIds,
          travelByMember: candidate.travel_by_member,
          scheduledStartsAt: candidate.scheduled_starts_at,
          venue: {
            ...venue,
            id: `${candidate.venue_osm_type}/${candidate.venue_osm_id}`,
            osm: {
              type: candidate.venue_osm_type,
              id: candidate.venue_osm_id,
            },
          },
          votes: (votesByCandidate.get(candidate.id) ?? []).length,
          votedBy: votesByCandidate.get(candidate.id) ?? [],
        };
      }),
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
