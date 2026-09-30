import { authorizeMeeting } from "../../../../../lib/meetings/capabilities";
import { obfuscateCoordinates } from "../../../../../lib/meetings/privacy";
import {
  ApiError,
  apiErrorResponse,
  getAdminClient,
  isCoordinates,
  isRecord,
  isTransportMode,
  parsePreferences,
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
      throw new ApiError("Use a participant invite token to submit a response.", 403);
    }

    const body = await readJson(request);
    if (!isRecord(body) || !isCoordinates(body.coordinates)) {
      throw new ApiError("coordinates must contain valid latitude and longitude values.", 400);
    }
    if (body.transportMode !== undefined && !isTransportMode(body.transportMode)) {
      throw new ApiError("transportMode is not supported.", 400);
    }
    const preferences = parsePreferences(body.preferences);
    if (!preferences) throw new ApiError("preferences must contain boolean values.", 400);

    const admin = getAdminClient();
    const participantResult = await admin
      .from("meeting_participants")
      .select("transport_mode")
      .eq("id", capability.participantId)
      .eq("meeting_id", meetingId)
      .maybeSingle();
    if (participantResult.error) throw new Error("Supabase database request failed.");
    if (!participantResult.data) throw new ApiError("Participant not found.", 404);
    const transportMode = body.transportMode ?? participantResult.data.transport_mode;
    if (!isTransportMode(transportMode)) {
      throw new ApiError("Select a supported transportMode before responding.", 400);
    }

    const approximate = obfuscateCoordinates(body.coordinates);
    const result = await admin.rpc("submit_meeting_response", {
      p_meeting_id: meetingId,
      p_participant_id: capability.participantId,
      p_latitude: approximate.latitude,
      p_longitude: approximate.longitude,
      p_transport_mode: transportMode,
      p_preferences: preferences,
    });

    if (result.error) {
      if (result.error.message.includes("no longer accepting")) {
        throw new ApiError("This meeting is no longer accepting responses.", 409);
      }
      if (result.error.message.includes("Participant not found")) {
        throw new ApiError("Participant not found.", 404);
      }
      console.error("Participant response failed:", result.error.code ?? "unknown");
      throw new ApiError(
        "The participant response could not be saved.",
        result.error.code === "P0001" ? 409 : 503,
      );
    }
    const participant = result.data?.[0];
    if (!participant) throw new ApiError("Participant not found.", 404);

    return Response.json({
      participant: {
        id: participant.id,
        name: participant.display_name,
        responseStatus: participant.status,
        transportMode: participant.transport_mode,
        preferences: participant.preferences,
        respondedAt: participant.responded_at,
        locationPrivacy: "approximately 200-350 metres from the submitted point",
      },
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
