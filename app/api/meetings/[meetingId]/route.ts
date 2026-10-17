import { randomUUID } from "node:crypto";
import {
  authorizeMeeting,
  createCapabilityToken,
  hashCapabilityToken,
} from "../../../../lib/meetings/capabilities";
import {
  ApiError,
  apiErrorResponse,
  getAdminClient,
  isUuid,
  isRecord,
  type MeetingPurpose,
  readJson,
} from "../../../../lib/meetings/shared";
import { requireRpcSuccess } from "../../../../lib/meetings/capabilities";
import { requireAuthenticatedUser } from "@/lib/supabase/server";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ meetingId: string }> },
) {
  try {
    const { meetingId } = await params;
    if (!isUuid(meetingId)) throw new ApiError("Meeting identifier is invalid.", 400);
    const { user } = await requireAuthenticatedUser();
    const result = await getAdminClient().rpc("delete_meeting_as_host", {
      p_meeting_id: meetingId,
      p_owner_user_id: user.id,
    });
    requireRpcSuccess(result);
    return Response.json({ message: "The meeting has been cancelled." });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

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
          "id, display_name, organizer, status, user_id, approximate_latitude, approximate_longitude, exact_latitude, exact_longitude, transport_mode, preferences, responded_at",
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
      ...(capability.kind === "organizer" ? { userId: participant.user_id } : {}),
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
        capability.participantId ?? null,
      isOrganizer: capability.kind === "organizer",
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

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ meetingId: string }> },
) {
  try {
    const { meetingId } = await params;
    const capability = await authorizeMeeting(request, meetingId);
    if (capability.kind !== "organizer" || !capability.userId) {
      throw new ApiError("Sign in as the meeting host to edit meeting details.", 403);
    }

    const body = await readJson(request);
    if (!isRecord(body)) throw new ApiError("Request body must be an object.", 400);

    const title =
      typeof body.title === "string" ? body.title.trim() : "";
    if (title.length < 1 || title.length > 120) {
      throw new ApiError("Meeting title must be between 1 and 120 characters.", 400);
    }

    const purposes: MeetingPurpose[] = [
      "study",
      "work",
      "presentation",
      "casual",
      "custom",
    ];
    if (typeof body.purpose !== "string" || !purposes.includes(body.purpose as MeetingPurpose)) {
      throw new ApiError("Select a supported meeting purpose.", 400);
    }
    const purpose = body.purpose as MeetingPurpose;
    const customPurpose =
      purpose === "custom" && typeof body.customPurpose === "string"
        ? body.customPurpose.trim()
        : null;
    if (
      (purpose === "custom" && (!customPurpose || customPurpose.length > 80)) ||
      (purpose !== "custom" && body.customPurpose !== null && body.customPurpose !== undefined)
    ) {
      throw new ApiError("Enter a custom purpose of 1 to 80 characters only when using Custom.", 400);
    }

    const durationMinutes = body.durationMinutes;
    if (
      typeof durationMinutes !== "number" ||
      ![30, 60, 90, 120, 150, 180, 210].includes(durationMinutes)
    ) {
      throw new ApiError("Meeting duration must be a supported 30-minute increment.", 400);
    }
    if (
      typeof body.availabilityStartsAt !== "string" ||
      !Number.isFinite(Date.parse(body.availabilityStartsAt)) ||
      typeof body.availabilityEndsAt !== "string" ||
      !Number.isFinite(Date.parse(body.availabilityEndsAt))
    ) {
      throw new ApiError("Choose valid availability start and end times.", 400);
    }
    const availabilityStartsAt = new Date(body.availabilityStartsAt).toISOString();
    const availabilityEndsAt = new Date(body.availabilityEndsAt).toISOString();
    const windowDuration = Date.parse(availabilityEndsAt) - Date.parse(availabilityStartsAt);
    if (windowDuration < durationMinutes * 60_000 || windowDuration > 31 * 24 * 60 * 60_000) {
      throw new ApiError("The availability window must fit the meeting and be no longer than 31 days.", 400);
    }
    if (
      !Array.isArray(body.inviteeUserIds) ||
      body.inviteeUserIds.length > 29 ||
      !body.inviteeUserIds.every(isUuid) ||
      new Set(body.inviteeUserIds).size !== body.inviteeUserIds.length
    ) {
      throw new ApiError("Additional invitees must be unique valid account IDs.", 400);
    }

    const admin = getAdminClient();
    const meetingResult = await admin
      .from("meetings")
      .select("owner_user_id, status, transport_mode")
      .eq("id", meetingId)
      .maybeSingle();
    if (meetingResult.error) throw new Error("Meeting could not be loaded.");
    if (!meetingResult.data) throw new ApiError("Meeting not found.", 404);
    if (meetingResult.data.owner_user_id !== capability.userId) {
      throw new ApiError("Only the meeting host can edit meeting details.", 403);
    }
    if (meetingResult.data.status === "finalized" || meetingResult.data.status === "cancelled") {
      throw new ApiError("Reopen the meeting before editing it.", 409);
    }

    const participantsResult = await admin
      .from("meeting_participants")
      .select("user_id")
      .eq("meeting_id", meetingId);
    if (participantsResult.error) throw new Error("Meeting participants could not be loaded.");
    const existingUserIds = new Set(
      (participantsResult.data ?? []).flatMap((participant) =>
        participant.user_id ? [participant.user_id] : [],
      ),
    );
    if (body.inviteeUserIds.some((userId) => existingUserIds.has(userId))) {
      throw new ApiError("One or more selected friends are already invited.", 409);
    }
    if ((participantsResult.data?.length ?? 0) + body.inviteeUserIds.length > 30) {
      throw new ApiError("A meeting can include up to 30 people, including the host.", 400);
    }

    const inviteeIds = body.inviteeUserIds;
    const participants: Array<{
      id: string;
      user_id: string;
      display_name: string;
      invite_token_hash: string;
    }> = [];
    if (inviteeIds.length > 0) {
      const [profilesResult, lowFriendshipsResult, highFriendshipsResult] = await Promise.all([
        admin.from("account_profiles").select("user_id, username").in("user_id", inviteeIds),
        admin
          .from("friendships")
          .select("user_low, user_high")
          .eq("user_low", capability.userId)
          .eq("status", "accepted")
          .in("user_high", inviteeIds),
        admin
          .from("friendships")
          .select("user_low, user_high")
          .eq("user_high", capability.userId)
          .eq("status", "accepted")
          .in("user_low", inviteeIds),
      ]);
      if (profilesResult.error || lowFriendshipsResult.error || highFriendshipsResult.error) {
        throw new Error("Friend account details could not be loaded.");
      }
      const profilesById = new Map(
        (profilesResult.data ?? []).map((profile) => [profile.user_id, profile]),
      );
      const acceptedFriendIds = new Set([
        ...(lowFriendshipsResult.data ?? []).map((friendship) => friendship.user_high),
        ...(highFriendshipsResult.data ?? []).map((friendship) => friendship.user_low),
      ]);
      if (inviteeIds.some((id) => !profilesById.has(id))) {
        throw new ApiError("One or more selected friend accounts could not be found.", 400);
      }
      if (inviteeIds.some((id) => !acceptedFriendIds.has(id))) {
        throw new ApiError("You can only invite accepted friends.", 403);
      }
      for (const userId of inviteeIds) {
        const profile = profilesById.get(userId);
        if (!profile) throw new ApiError("A selected friend could not be found.", 400);
        participants.push({
          id: randomUUID(),
          user_id: userId,
          display_name: profile.username,
          invite_token_hash: hashCapabilityToken(createCapabilityToken()),
        });
      }
    }

    const rpcResult = await admin.rpc("edit_meeting", {
      p_meeting_id: meetingId,
      p_meeting: {
        title,
        purpose,
        custom_purpose: customPurpose,
        availability_starts_at: availabilityStartsAt,
        availability_ends_at: availabilityEndsAt,
        duration_minutes: durationMinutes,
        starts_at: availabilityStartsAt,
        ends_at: new Date(Date.parse(availabilityStartsAt) + durationMinutes * 60_000).toISOString(),
      },
      p_participants: participants,
    });
    if (rpcResult.error) {
      console.error("Meeting edit failed:", rpcResult.error.code ?? "unknown");
      if (rpcResult.error.code === "P0001") {
        throw new ApiError("The meeting changed and could not be edited. Refresh and try again.", 409);
      }
      if (rpcResult.error.code === "23505") {
        throw new ApiError("One or more selected friends are already invited.", 409);
      }
      throw new ApiError("Meeting details could not be saved.", 503);
    }
    return Response.json({ meetingId, status: "collecting_responses" });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
