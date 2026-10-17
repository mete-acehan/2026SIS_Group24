import { requireRpcSuccess } from "@/lib/meetings/capabilities";
import { apiErrorResponse, getAdminClient, isUuid } from "@/lib/meetings/shared";
import { requireAuthenticatedUser } from "@/lib/supabase/server";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ meetingId: string }> },
) {
  try {
    const { meetingId } = await params;
    if (!isUuid(meetingId)) {
      return Response.json({ error: "Meeting identifier is invalid." }, { status: 400 });
    }
    const { user } = await requireAuthenticatedUser();
    const result = await getAdminClient().rpc("withdraw_from_meeting", {
      p_meeting_id: meetingId,
      p_user_id: user.id,
    });
    requireRpcSuccess(result);
    return Response.json({
      outcome: result.data,
      message:
        result.data === "meeting_deleted"
          ? "The meeting was deleted because fewer than two participants remained."
          : "You are no longer attending. Recommendations were cleared so the host can refresh options for the updated group.",
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
