import { requireOrganizer, requireRpcSuccess } from "../../../../../lib/meetings/capabilities";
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
    await requireOrganizer(request, meetingId);
    const body = await readJson(request);
    if (!isRecord(body) || !isUuid(body.candidateId)) {
      throw new ApiError("candidateId must be a valid UUID.", 400);
    }

    const result = await getAdminClient().rpc("finalize_meeting", {
      p_meeting_id: meetingId,
      p_candidate_id: body.candidateId,
    });
    requireRpcSuccess(result);
    return Response.json({
      meetingId,
      candidateId: body.candidateId,
      status: "finalized",
      finalizedAt: new Date().toISOString(),
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
