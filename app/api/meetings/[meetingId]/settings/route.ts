import { requireOrganizer } from "../../../../../lib/meetings/capabilities";
import {
  ApiError,
  apiErrorResponse,
  getAdminClient,
  isRecord,
  parsePreferences,
  readJson,
} from "../../../../../lib/meetings/shared";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ meetingId: string }> },
) {
  try {
    const { meetingId } = await params;
    await requireOrganizer(request, meetingId);
    const body = await readJson(request);
    if (!isRecord(body)) throw new ApiError("Request body must be an object.", 400);
    if (
      (body.maxTravelMinutes !== null &&
        (typeof body.maxTravelMinutes !== "number" ||
          !Number.isInteger(body.maxTravelMinutes) ||
          body.maxTravelMinutes < 1 ||
          body.maxTravelMinutes > 360))
    ) {
      throw new ApiError("maxTravelMinutes must be an integer between 1 and 360.", 400);
    }
    const preferences = parsePreferences(body.preferences);
    if (!preferences) throw new ApiError("preferences must contain supported values.", 400);

    const result = await getAdminClient()
      .from("meetings")
      .update({ max_travel_minutes: body.maxTravelMinutes, preferences })
      .eq("id", meetingId)
      .eq("status", "collecting_responses")
      .select("id")
      .maybeSingle();
    if (result.error) throw new Error("Meeting settings could not be saved.");
    if (!result.data) {
      throw new ApiError("Meeting settings can no longer be changed.", 409);
    }
    return Response.json({ meetingId, maxTravelMinutes: body.maxTravelMinutes, preferences });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
