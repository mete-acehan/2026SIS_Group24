import { apiErrorResponse, getAdminClient, isRecord, isUuid, readJson } from "@/lib/meetings/shared";
import { requireAuthenticatedUser } from "@/lib/supabase/server";

function pair(first: string, second: string): [string, string] {
  return first < second ? [first, second] : [second, first];
}

export async function PATCH(request: Request) {
  try {
    const { user } = await requireAuthenticatedUser();
    const body = await readJson(request);
    if (!isRecord(body) || !isUuid(body.userId) || !["accept", "decline"].includes(String(body.action))) {
      return Response.json({ error: "userId and accept/decline action are required." }, { status: 400 });
    }
    const [userLow, userHigh] = pair(user.id, body.userId);
    const admin = getAdminClient();
    const result = await admin
      .from("friendships")
      .select("requested_by, status")
      .eq("user_low", userLow)
      .eq("user_high", userHigh)
      .maybeSingle();
    if (result.error) throw new Error("Friend request could not be loaded.");
    if (!result.data || result.data.status !== "pending" || result.data.requested_by === user.id) {
      return Response.json({ error: "There is no incoming friend request to process." }, { status: 404 });
    }
    const update = body.action === "accept"
      ? await admin
          .from("friendships")
          .update({ status: "accepted", updated_at: new Date().toISOString() })
          .eq("user_low", userLow)
          .eq("user_high", userHigh)
      : await admin
          .from("friendships")
          .delete()
          .eq("user_low", userLow)
          .eq("user_high", userHigh);
    if (update.error) throw new Error("Friend request could not be updated.");
    return Response.json({ updated: true });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
