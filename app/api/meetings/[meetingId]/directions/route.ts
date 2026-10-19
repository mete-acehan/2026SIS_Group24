import { authorizeMeeting } from "../../../../../lib/meetings/capabilities";
import { getRoute } from "../../../../../lib/valhalla";
import {
  ApiError,
  apiErrorResponse,
  getAdminClient,
  isCoordinates,
  isRecord,
  isTransportMode,
  type TransportMode,
} from "../../../../../lib/meetings/shared";

function getValhallaCosting(mode: TransportMode) {
  switch (mode) {
    case "public_transport":
      return "multimodal";
    case "walking":
      return "pedestrian";
    case "driving":
      return "auto";
    case "cycling":
      return "bicycle";
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ meetingId: string }> },
) {
  try {
    const { meetingId } = await params;
    const capability = await authorizeMeeting(request, meetingId);
    if (!capability.participantId) {
      throw new ApiError("A participant invite token is required for directions.", 403);
    }

    const admin = getAdminClient();
    const meetingResult = await admin
      .from("meetings")
      .select("status, final_candidate_id")
      .eq("id", meetingId)
      .maybeSingle();
    if (meetingResult.error) throw new Error("Supabase database request failed.");
    if (!meetingResult.data) throw new ApiError("Meeting not found.", 404);
    if (meetingResult.data.status !== "finalized" || !meetingResult.data.final_candidate_id) {
      throw new ApiError("Directions are available after the meeting is finalized.", 409);
    }

    const [participantResult, candidateResult] = await Promise.all([
      admin
        .from("meeting_participants")
        .select("status, exact_latitude, exact_longitude, transport_mode")
        .eq("meeting_id", meetingId)
        .eq("id", capability.participantId)
        .maybeSingle(),
      admin
        .from("meeting_candidates")
        .select("venue, scheduled_starts_at")
        .eq("meeting_id", meetingId)
        .eq("id", meetingResult.data.final_candidate_id)
        .maybeSingle(),
    ]);
    if (participantResult.error || candidateResult.error) {
      throw new Error("Supabase database request failed.");
    }
    const participant = participantResult.data;
    if (!participant) throw new ApiError("Participant not found.", 404);
    if (participant.status !== "responded") {
      throw new ApiError("Submit a meeting response before requesting directions.", 403);
    }
    if (
      participant.exact_latitude === null ||
      participant.exact_longitude === null ||
      !isTransportMode(participant.transport_mode)
    ) {
      return Response.json(
        {
          code: "EXACT_LOCATION_REQUIRED",
          error: "Add your private starting point to get a precise route.",
        },
        { status: 409, headers: { "Cache-Control": "private, no-store" } },
      );
    }
    if (!candidateResult.data || !isRecord(candidateResult.data.venue)) {
      throw new Error("The finalized meeting venue is invalid.");
    }
    const venueLocation = candidateResult.data.venue.location;
    if (!isCoordinates(venueLocation)) {
      throw new Error("The finalized meeting venue coordinates are invalid.");
    }

    const origin = {
      latitude: participant.exact_latitude,
      longitude: participant.exact_longitude,
    };
    const destination = venueLocation;
    const route = await getRoute({
      locations: [
        { lat: origin.latitude, lon: origin.longitude },
        { lat: destination.latitude, lon: destination.longitude },
      ],
      costing: getValhallaCosting(participant.transport_mode),
      units: "kilometers",
      departureAt: Date.parse(candidateResult.data.scheduled_starts_at),
    });

    return Response.json(
      { origin, destination, transportMode: participant.transport_mode, route },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return apiErrorResponse(error);
  }
}
