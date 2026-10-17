import { readJson, apiErrorResponse, getAdminClient, isRecord, isUuid, ApiError } from "@/lib/meetings/shared";
import { requireRpcSuccess } from "@/lib/meetings/capabilities";
import { requireAuthenticatedUser } from "@/lib/supabase/server";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ meetingId: string }> },
) {
  try {
    const { meetingId } = await params;
    if (!isUuid(meetingId)) {
      throw new ApiError("Meeting identifier is invalid.", 400);
    }
    const { user } = await requireAuthenticatedUser();
    const body = await readJson(request);
    if (!isRecord(body) || !isUuid(body.participantId)) {
      throw new ApiError("Select a valid invited participant to become host.", 400);
    }
    const result = await getAdminClient().rpc("transfer_meeting_host", {
      p_meeting_id: meetingId,
      p_current_owner_user_id: user.id,
      p_new_host_participant_id: body.participantId,
    });
    requireRpcSuccess(result);
    return Response.json({ message: "Meeting hosting has been transferred." });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
