import { apiErrorResponse, getAdminClient, isRecord, isUuid, readJson } from "@/lib/meetings/shared";
import { requireAuthenticatedUser } from "@/lib/supabase/server";

function pair(first: string, second: string): [string, string] {
  return first < second ? [first, second] : [second, first];
}

export async function GET(request: Request) {
  try {
    const { user } = await requireAuthenticatedUser();
    const admin = getAdminClient();
    const username = new URL(request.url).searchParams.get("username");
    if (username !== null) {
      const normalized = username.trim().toLowerCase();
      if (!/^[a-z0-9_]{3,24}$/.test(normalized)) {
        return Response.json({ error: "Enter a valid exact username." }, { status: 400 });
      }
      const match = await admin
        .from("account_profiles")
        .select("user_id, username")
        .eq("username", normalized)
        .maybeSingle();
      if (match.error) throw new Error("Username lookup failed.");
      if (!match.data || match.data.user_id === user.id) {
        return Response.json({ user: null }, { headers: { "Cache-Control": "private, no-store" } });
      }
      const [low, high] = pair(user.id, match.data.user_id);
      const relation = await admin
        .from("friendships")
        .select("status, requested_by")
        .eq("user_low", low)
        .eq("user_high", high)
        .maybeSingle();
      if (relation.error) throw new Error("Friend status could not be loaded.");
      return Response.json(
        {
          user: {
            userId: match.data.user_id,
            username: match.data.username,
            relationship: relation.data
              ? relation.data.status === "accepted"
                ? "friend"
                : relation.data.requested_by === user.id
                  ? "request_sent"
                  : "request_received"
              : "none",
          },
        },
        { headers: { "Cache-Control": "private, no-store" } },
      );
    }

    const [lowResult, highResult] = await Promise.all([
      admin.from("friendships").select("user_low, user_high, requested_by, status, created_at").eq("user_low", user.id),
      admin.from("friendships").select("user_low, user_high, requested_by, status, created_at").eq("user_high", user.id),
    ]);
    if (lowResult.error || highResult.error) throw new Error("Friends could not be loaded.");
    const relations = [...(lowResult.data ?? []), ...(highResult.data ?? [])];
    if (new URL(request.url).searchParams.get("summary") === "1") {
      return Response.json(
        {
          incomingRequestCount: relations.filter(
            (relation) =>
              relation.status === "pending" && relation.requested_by !== user.id,
          ).length,
        },
        { headers: { "Cache-Control": "private, no-store" } },
      );
    }
    const friendIds = [...new Set(relations.map((relation) =>
      relation.user_low === user.id ? relation.user_high : relation.user_low,
    ))];
    const profiles = friendIds.length
      ? await admin.from("account_profiles").select("user_id, username").in("user_id", friendIds)
      : { data: [], error: null };
    if (profiles.error) throw new Error("Friend profiles could not be loaded.");
    const usernameById = new Map((profiles.data ?? []).map((profile) => [profile.user_id, profile.username]));
    return Response.json(
      {
        friends: relations.flatMap((relation) =>
          relation.status === "accepted"
            ? [{
                userId: relation.user_low === user.id ? relation.user_high : relation.user_low,
                username: usernameById.get(relation.user_low === user.id ? relation.user_high : relation.user_low) ?? "",
              }]
            : [],
        ),
        requests: relations.flatMap((relation) => {
          if (relation.status !== "pending") return [];
          const otherId = relation.user_low === user.id ? relation.user_high : relation.user_low;
          return [{
            userId: otherId,
            username: usernameById.get(otherId) ?? "",
            direction: relation.requested_by === user.id ? "sent" : "received",
            createdAt: relation.created_at,
          }];
        }),
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const { user } = await requireAuthenticatedUser();
    const friendId = new URL(request.url).searchParams.get("userId");
    if (!isUuid(friendId) || friendId === user.id) {
      return Response.json({ error: "A valid friend is required." }, { status: 400 });
    }

    const [userLow, userHigh] = pair(user.id, friendId);
    const result = await getAdminClient()
      .from("friendships")
      .delete()
      .eq("user_low", userLow)
      .eq("user_high", userHigh)
      .eq("status", "accepted")
      .select("user_low")
      .maybeSingle();
    if (result.error) throw new Error("Friend could not be removed.");
    if (!result.data) {
      return Response.json({ error: "This accepted friendship no longer exists." }, { status: 404 });
    }

    return Response.json({ removed: true });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const { user } = await requireAuthenticatedUser();
    const body = await readJson(request);
    if (
      !isRecord(body) ||
      typeof body.username !== "string" ||
      !/^[a-z0-9_]{3,24}$/i.test(body.username.trim())
    ) {
      return Response.json({ error: "A valid exact username is required." }, { status: 400 });
    }
    const admin = getAdminClient();
    const friend = await admin
      .from("account_profiles")
      .select("user_id")
      .eq("username", body.username.trim().toLowerCase())
      .maybeSingle();
    if (friend.error) throw new Error("Username lookup failed.");
    if (!friend.data || friend.data.user_id === user.id) {
      return Response.json({ error: "That username could not be added." }, { status: 404 });
    }
    const [low, high] = pair(user.id, friend.data.user_id);
    const existing = await admin
      .from("friendships")
      .select("status, requested_by")
      .eq("user_low", low)
      .eq("user_high", high)
      .maybeSingle();
    if (existing.error) throw new Error("Friend status could not be loaded.");
    if (existing.data?.status === "accepted") {
      return Response.json({ error: "You are already friends." }, { status: 409 });
    }
    if (existing.data) {
      return Response.json(
        {
          error: existing.data.requested_by === user.id
            ? "Your friend request is already pending."
            : "This person has already sent you a request. Accept it from your friends page.",
        },
        { status: 409 },
      );
    }
    const result = await admin.from("friendships").insert({
      user_low: low,
      user_high: high,
      requested_by: user.id,
      status: "pending",
    });
    if (result.error) throw new Error("Friend request could not be sent.");
    return Response.json({ sent: true }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
