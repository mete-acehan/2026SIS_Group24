import { authorizeMeeting, requireRpcSuccess } from "../../../../../lib/meetings/capabilities";
import {
  ApiError,
  apiErrorResponse,
  getAdminClient,
  isRecord,
  isUuid,
  readJson,
} from "../../../../../lib/meetings/shared";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ meetingId: string }> },
) {
  try {
    const { meetingId } = await params;
    const capability = await authorizeMeeting(request, meetingId);
    if (capability.kind !== "participant") {
      throw new ApiError("Use a participant invite token to vote.", 403);
    }
    const body = await readJson(request);
    if (!isRecord(body) || !isUuid(body.candidateId)) {
      throw new ApiError("candidateId must be a valid UUID.", 400);
    }

    const result = await getAdminClient().rpc("cast_meeting_vote", {
      p_meeting_id: meetingId,
      p_participant_id: capability.participantId,
      p_candidate_id: body.candidateId,
    });
    requireRpcSuccess(result);
    return Response.json({ meetingId, candidateId: body.candidateId, status: "voted" });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
