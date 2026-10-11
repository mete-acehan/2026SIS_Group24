import { authorizeMeeting } from "../../../../../../lib/meetings/capabilities";
import {
  ApiError,
  apiErrorResponse,
  getAdminClient,
  isCoordinates,
  isRecord,
  readJson,
} from "../../../../../../lib/meetings/shared";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ meetingId: string }> },
) {
  try {
    const { meetingId } = await params;
    const capability = await authorizeMeeting(request, meetingId);
    if (capability.kind !== "participant") {
      throw new ApiError("A participant invite token is required.", 403);
    }

    const body = await readJson(request);
    if (!isRecord(body) || !isCoordinates(body.coordinates)) {
      throw new ApiError("A valid private starting location is required.", 400);
    }

    const admin = getAdminClient();
    const meetingResult = await admin
      .from("meetings")
      .select("status")
      .eq("id", meetingId)
      .maybeSingle();
    if (meetingResult.error) throw new Error("Supabase database request failed.");
    if (!meetingResult.data) throw new ApiError("Meeting not found.", 404);
    if (meetingResult.data.status !== "finalized") {
      throw new ApiError("Private directions locations can be updated after the meeting is finalized.", 409);
    }

    const participantResult = await admin
      .from("meeting_participants")
      .select("status")
      .eq("meeting_id", meetingId)
      .eq("id", capability.participantId)
      .maybeSingle();
    if (participantResult.error) throw new Error("Supabase database request failed.");
    if (!participantResult.data) throw new ApiError("Participant not found.", 404);
    if (participantResult.data.status !== "responded") {
      throw new ApiError("Submit a meeting response before setting a directions location.", 403);
    }

    const updateResult = await admin
      .from("meeting_participants")
      .update({
        exact_latitude: body.coordinates.latitude,
        exact_longitude: body.coordinates.longitude,
      })
      .eq("meeting_id", meetingId)
      .eq("id", capability.participantId)
      .select("id")
      .maybeSingle();
    if (updateResult.error) throw new Error("Supabase database request failed.");
    if (!updateResult.data) throw new ApiError("Participant not found.", 404);

    return Response.json({ saved: true }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
