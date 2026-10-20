import { apiErrorResponse, getAdminClient, isRecord } from "@/lib/meetings/shared";
import { requireAuthenticatedUser } from "@/lib/supabase/server";

export async function GET() {
  try {
    const { user } = await requireAuthenticatedUser();
    const admin = getAdminClient();
    const participantResult = await admin
      .from("meeting_participants")
      .select("id, meeting_id, status, organizer, display_name")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    if (participantResult.error) throw new Error("Meeting invitations could not be loaded.");
    const participants = participantResult.data ?? [];
    const meetingIds = [...new Set(participants.map((participant) => participant.meeting_id))];
    const meetingsResult = meetingIds.length
      ? await admin
          .from("meetings")
          .select("id, title, purpose, custom_purpose, availability_starts_at, availability_ends_at, duration_minutes, status, final_candidate_id, owner_user_id, created_at")
          .in("id", meetingIds)
          .order("created_at", { ascending: false })
      : { data: [], error: null };
    if (meetingsResult.error) throw new Error("Meeting list could not be loaded.");
    const finalCandidateIds = (meetingsResult.data ?? [])
      .flatMap((meeting) => meeting.final_candidate_id ? [meeting.final_candidate_id] : []);
    const finalCandidatesResult = finalCandidateIds.length
      ? await admin
          .from("meeting_candidates")
          .select("id, meeting_id, venue, scheduled_starts_at")
          .in("id", finalCandidateIds)
      : { data: [], error: null };
    if (finalCandidatesResult.error) {
      throw new Error("Finalised meeting details could not be loaded.");
    }
    const finalCandidatesById = new Map(
      (finalCandidatesResult.data ?? []).map((candidate) => [candidate.id, candidate]),
    );
    const allParticipantsResult = meetingIds.length
      ? await admin
          .from("meeting_participants")
          .select("id, meeting_id, user_id, display_name")
          .in("meeting_id", meetingIds)
      : { data: [], error: null };
    if (allParticipantsResult.error) {
      throw new Error("Meeting participants could not be loaded.");
    }
    const meetingsById = new Map((meetingsResult.data ?? []).map((meeting) => [meeting.id, meeting]));
    const eligibleHostsByMeeting = new Map<string, Array<{ participantId: string; name: string }>>();
    for (const participant of allParticipantsResult.data ?? []) {
      const meeting = meetingsById.get(participant.meeting_id);
      if (!meeting || meeting.owner_user_id !== user.id || !participant.user_id || participant.user_id === user.id) {
        continue;
      }
      const eligibleHosts = eligibleHostsByMeeting.get(participant.meeting_id) ?? [];
      eligibleHosts.push({
        participantId: participant.id,
        name: participant.display_name,
      });
      eligibleHostsByMeeting.set(participant.meeting_id, eligibleHosts);
    }
    const participantByMeeting = new Map(participants.map((participant) => [participant.meeting_id, participant]));
    const meetings = (meetingsResult.data ?? []).map((meeting) => {
      const participant = participantByMeeting.get(meeting.id);
      const candidate = meeting.final_candidate_id
        ? finalCandidatesById.get(meeting.final_candidate_id)
        : undefined;
      if (meeting.status === "finalized" && meeting.final_candidate_id && !candidate) {
        throw new Error("A finalised meeting is missing its selected recommendation.");
      }
      const venueName =
        candidate && isRecord(candidate.venue) && typeof candidate.venue.name === "string"
          ? candidate.venue.name
          : null;
      return {
        id: meeting.id,
        title: meeting.title,
        purpose: meeting.purpose,
        customPurpose: meeting.custom_purpose,
        availabilityStartsAt: meeting.availability_starts_at,
        availabilityEndsAt: meeting.availability_ends_at,
        status: meeting.status,
        finalCandidateId: meeting.final_candidate_id,
        finalVenue: candidate && candidate.meeting_id === meeting.id && venueName
          ? {
              name: venueName,
              startsAt: candidate.scheduled_starts_at,
              endsAt: new Date(
                Date.parse(candidate.scheduled_starts_at) + meeting.duration_minutes * 60_000,
              ).toISOString(),
            }
          : null,
        invited: participant?.status === "invited",
        responded: participant?.status === "responded",
        organizer: meeting.owner_user_id === user.id,
        eligibleHosts: eligibleHostsByMeeting.get(meeting.id) ?? [],
      };
    });
    return Response.json({ meetings }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
