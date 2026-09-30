import {
  ApiError,
  apiErrorResponse,
  getAdminClient,
} from "../../../../lib/meetings/shared";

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
      bbox[2] - bbox[0] > 1 ||
      bbox[3] - bbox[1] > 1
    ) {
      throw new ApiError(
        "bbox must be minLongitude,minLatitude,maxLongitude,maxLatitude within a 1-degree view.",
        400,
      );
    }

    const result = await getAdminClient().rpc("osm_map_features", {
      p_min_longitude: bbox[0],
      p_min_latitude: bbox[1],
      p_max_longitude: bbox[2],
      p_max_latitude: bbox[3],
      p_limit: 1500,
    });
    if (result.error) {
      console.error("Supabase OSM map query failed:", {
        code: result.error.code,
        message: result.error.message,
        details: result.error.details,
        hint: result.error.hint,
      });
      throw new Error("Supabase OSM map query failed.");
    }
    return Response.json(result.data);
  } catch (error) {
    return apiErrorResponse(error);
  }
}
