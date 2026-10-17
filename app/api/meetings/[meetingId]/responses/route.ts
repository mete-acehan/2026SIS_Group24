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
    if (!capability.participantId) {
      throw new ApiError("Use a participant invite token to submit a response.", 403);
    }

    const body = await readJson(request);
    if (
      !isRecord(body) ||
      !isCoordinates(body.coordinates) ||
      !Array.isArray(body.availability) ||
      body.availability.length < 1 ||
      body.availability.length > 1488 ||
      body.availability.some(
        (slot) =>
          typeof slot !== "string" ||
          !Number.isFinite(Date.parse(slot)) ||
          ![0, 30].includes(new Date(slot).getUTCMinutes()) ||
          new Date(slot).getUTCSeconds() !== 0 ||
          new Date(slot).getUTCMilliseconds() !== 0,
      ) ||
      new Set(body.availability).size !== body.availability.length
    ) {
      throw new ApiError(
        "coordinates and between one and 1,488 unique, half-hour availability blocks are required.",
        400,
      );
    }
    if (body.transportMode !== undefined && !isTransportMode(body.transportMode)) {
      throw new ApiError("transportMode is not supported.", 400);
    }
    const preferences = parsePreferences(body.preferences);
    if (!preferences) throw new ApiError("preferences must contain boolean values.", 400);

    const admin = getAdminClient();
    const [participantResult, meetingResult] = await Promise.all([
      admin
      .from("meeting_participants")
      .select("transport_mode")
      .eq("id", capability.participantId)
      .eq("meeting_id", meetingId)
      .maybeSingle(),
      admin
        .from("meetings")
        .select("availability_starts_at, availability_ends_at")
        .eq("id", meetingId)
        .maybeSingle(),
    ]);
    if (participantResult.error || meetingResult.error) {
      throw new Error("Supabase database request failed.");
    }
    if (!participantResult.data) throw new ApiError("Participant not found.", 404);
    if (!meetingResult.data) throw new ApiError("Meeting not found.", 404);

    const availabilityStart = Date.parse(meetingResult.data.availability_starts_at);
    const availabilityEnd = Date.parse(meetingResult.data.availability_ends_at);
    const availability = body.availability.map((slot) => new Date(slot as string).toISOString());
    if (
      availability.some((slot) => {
        const startsAt = Date.parse(slot);
        return startsAt < availabilityStart || startsAt + 30 * 60_000 > availabilityEnd;
      })
    ) {
      throw new ApiError("Availability blocks must fall within the meeting window.", 400);
    }

    const transportMode = body.transportMode ?? participantResult.data.transport_mode;
    if (!isTransportMode(transportMode)) {
      throw new ApiError("Select a supported transportMode before responding.", 400);
    }

    const approximate = obfuscateCoordinates(body.coordinates);
    const result = await admin.rpc("submit_meeting_response", {
      p_meeting_id: meetingId,
      p_participant_id: capability.participantId,
      p_exact_latitude: body.coordinates.latitude,
      p_exact_longitude: body.coordinates.longitude,
      p_approximate_latitude: approximate.latitude,
      p_approximate_longitude: approximate.longitude,
      p_transport_mode: transportMode,
      p_preferences: preferences,
      p_availability: availability,
    });

    if (result.error) {
      if (result.error.message.includes("no longer accepting")) {
        throw new ApiError("This meeting is no longer accepting responses.", 409);
      }
      if (result.error.message.includes("Participant not found")) {
        throw new ApiError("Participant not found.", 404);
      }
      console.error(
        "Participant response failed:",
        result.error.code ?? "unknown",
        result.error.message,
      );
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
        locationPrivacy:
          "The submitted point is stored privately for your directions; group maps show an offset point.",
      },
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
