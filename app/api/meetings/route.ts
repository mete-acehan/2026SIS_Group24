import { createMeeting, validateCreateMeeting } from "../../../lib/meetings/create";
import {
  apiErrorResponse,
  readJson,
} from "../../../lib/meetings/shared";

export async function POST(request: Request) {
  try {
    const input = validateCreateMeeting(await readJson(request));
    const created = await createMeeting(input, request.url);
    return Response.json(
      {
        meeting: {
          id: created.meetingId,
          title: input.title,
          purpose: input.purpose,
          customPurpose: input.customPurpose,
          startsAt: input.startsAt,
          endsAt: input.endsAt,
          availabilityStartsAt: input.availabilityStartsAt,
          availabilityEndsAt: input.availabilityEndsAt,
          durationMinutes: input.durationMinutes,
          transportMode: input.transportMode,
          maxTravelMinutes: input.maxTravelMinutes,
          preferences: input.preferences,
          status: "collecting_responses",
        },
        organizerToken: created.organizerToken,
        participants: created.participants,
      },
      { status: 201 },
    );
  } catch (error) {
    return apiErrorResponse(error);
  }
}
