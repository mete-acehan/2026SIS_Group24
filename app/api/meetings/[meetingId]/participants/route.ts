import { randomUUID } from "node:crypto";
import {
  createCapabilityToken,
  hashCapabilityToken,
  requireOrganizer,
  requireRpcSuccess,
} from "../../../../../lib/meetings/capabilities";
import {
  ApiError,
  apiErrorResponse,
  getAdminClient,
  isRecord,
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
    if (!isRecord(body) || !Array.isArray(body.participants)) {
      throw new ApiError("participants must be an array of names.", 400);
    }
    if (body.participants.length < 1 || body.participants.length > 29) {
      throw new ApiError("Add between 1 and 29 participants at a time.", 400);
    }

    const admin = getAdminClient();
    const meetingResult = await admin
      .from("meetings")
      .select("status, transport_mode")
      .eq("id", meetingId)
      .maybeSingle();
    if (meetingResult.error) throw new Error("Supabase database request failed.");
    if (!meetingResult.data) throw new ApiError("Meeting not found.", 404);
    const meeting = meetingResult.data;
    if (meeting.status !== "collecting_responses") {
      throw new ApiError("New invitations are closed for this meeting.", 409);
    }

    const participants = body.participants.map((name, index) => {
      if (typeof name !== "string" || name.trim().length === 0 || name.trim().length > 80) {
        throw new ApiError(`participants[${index}] must be a name of 1 to 80 characters.`, 400);
      }
      const inviteToken = createCapabilityToken();
      return {
        id: randomUUID(),
        meeting_id: meetingId,
        display_name: name.trim(),
        organizer: false,
        status: "invited",
        transport_mode: meeting.transport_mode,
        invite_token_hash: hashCapabilityToken(inviteToken),
        inviteToken,
        inviteUrl: new URL(`/meetings/${meetingId}#invite=${inviteToken}`, request.url).toString(),
      };
    });

    const result = await admin.rpc("add_meeting_participants", {
      p_meeting_id: meetingId,
      p_participants: participants.map(
        ({ id, display_name, invite_token_hash }) => ({
          id,
          display_name,
          invite_token_hash,
        }),
      ),
    });
    requireRpcSuccess(result);

    return Response.json(
      {
        participants: participants.map(
          ({ id, display_name, inviteToken, inviteUrl }) => ({
            id,
            name: display_name,
            inviteToken,
            inviteUrl,
          }),
        ),
      },
      { status: 201 },
    );
  } catch (error) {
    return apiErrorResponse(error);
  }
}
