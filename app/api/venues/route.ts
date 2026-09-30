import {
  ApiError,
  apiErrorResponse,
  getAdminClient,
  isRecord,
} from "../../../lib/meetings/shared";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const bbox = url.searchParams.get("bbox")?.split(",").map(Number);
    if (
      !bbox ||
      bbox.length !== 4 ||
      bbox.some((coordinate) => !Number.isFinite(coordinate)) ||
      bbox[0] < -180 ||
      bbox[2] > 180 ||
      bbox[1] < -90 ||
      bbox[3] > 90 ||
      bbox[0] >= bbox[2] ||
      bbox[1] >= bbox[3] ||
      bbox[2] - bbox[0] > 2 ||
      bbox[3] - bbox[1] > 2
    ) {
      throw new ApiError(
        "bbox must be minLongitude,minLatitude,maxLongitude,maxLatitude within a 2-degree view.",
        400,
      );
    }
    const requestedLimit = Number(url.searchParams.get("limit") ?? "100");
    if (!Number.isInteger(requestedLimit) || requestedLimit < 1 || requestedLimit > 200) {
      throw new ApiError("limit must be an integer between 1 and 200.", 400);
    }

    const result = await getAdminClient().rpc("nearby_osm_venues", {
      p_center_latitude: (bbox[1] + bbox[3]) / 2,
      p_center_longitude: (bbox[0] + bbox[2]) / 2,
      p_min_latitude: bbox[1],
      p_max_latitude: bbox[3],
      p_min_longitude: bbox[0],
      p_max_longitude: bbox[2],
      p_limit: requestedLimit,
    });
    if (result.error) {
      console.error("Supabase OSM venue query failed:", {
        code: result.error.code,
        message: result.error.message,
        details: result.error.details,
        hint: result.error.hint,
      });
      throw new Error("Supabase OSM venue query failed.");
    }

    const venues = result.data ?? [];
    if (venues.some((venue) => !isRecord(venue))) {
      throw new Error("Supabase returned an invalid OSM venue record.");
    }
    return Response.json({ venues });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
