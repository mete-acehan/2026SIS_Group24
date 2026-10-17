import { authorizeMeeting, requireRpcSuccess } from "../../../../../lib/meetings/capabilities";
import {
  ApiError,
  apiErrorResponse,
  getAdminClient,
} from "../../../../../lib/meetings/shared";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ meetingId: string }> },
) {
  try {
    const { meetingId } = await params;
    const capability = await authorizeMeeting(request, meetingId);
    if (capability.kind !== "organizer") {
      throw new ApiError("Only the meeting host can reopen it.", 403);
    }

    const result = await getAdminClient().rpc("reopen_finalized_meeting", {
      p_meeting_id: meetingId,
    });
    requireRpcSuccess(result);
    return Response.json({ meetingId, status: "voting" });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
