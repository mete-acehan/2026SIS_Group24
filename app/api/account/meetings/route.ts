import { apiErrorResponse, getAdminClient } from "@/lib/meetings/shared";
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
          .select("id, title, purpose, custom_purpose, availability_starts_at, availability_ends_at, status, final_candidate_id, created_at")
          .in("id", meetingIds)
          .order("created_at", { ascending: false })
      : { data: [], error: null };
    if (meetingsResult.error) throw new Error("Meeting list could not be loaded.");
    const participantByMeeting = new Map(participants.map((participant) => [participant.meeting_id, participant]));
    const meetings = (meetingsResult.data ?? []).map((meeting) => {
      const participant = participantByMeeting.get(meeting.id);
      return {
        id: meeting.id,
        title: meeting.title,
        purpose: meeting.purpose,
        customPurpose: meeting.custom_purpose,
        availabilityStartsAt: meeting.availability_starts_at,
        availabilityEndsAt: meeting.availability_ends_at,
        status: meeting.status,
        finalCandidateId: meeting.final_candidate_id,
        invited: participant?.status === "invited",
        responded: participant?.status === "responded",
        organizer: participant?.organizer ?? false,
      };
    });
    return Response.json({ meetings }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
