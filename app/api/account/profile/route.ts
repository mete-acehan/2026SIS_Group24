import { apiErrorResponse, getAdminClient, isCoordinates, isRecord, readJson } from "@/lib/meetings/shared";
import { requireAuthenticatedUser } from "@/lib/supabase/server";

function normalizeUsername(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const username = value.trim().toLowerCase();
  return /^[a-z0-9_]{3,24}$/.test(username) ? username : null;
}

export async function GET() {
  try {
    const { user } = await requireAuthenticatedUser();
    const result = await getAdminClient()
      .from("account_profiles")
      .select("user_id, username, starting_latitude, starting_longitude")
      .eq("user_id", user.id)
      .maybeSingle();
    if (result.error) throw new Error("Account profile could not be loaded.");
    if (!result.data) return Response.json({ profile: null }, { headers: { "Cache-Control": "private, no-store" } });
    return Response.json(
      {
        profile: {
          userId: result.data.user_id,
          email: user.email,
          username: result.data.username,
          startingLocation: {
            latitude: result.data.starting_latitude,
            longitude: result.data.starting_longitude,
          },
        },
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const { user } = await requireAuthenticatedUser();
    const body = await readJson(request);
    if (!isRecord(body) || !isCoordinates(body.startingLocation)) {
      return Response.json({ error: "A valid starting location is required." }, { status: 400 });
    }
    const username = normalizeUsername(body.username);
    if (!username) {
      return Response.json(
        { error: "Username must be 3–24 characters using lowercase letters, numbers, and underscores." },
        { status: 400 },
      );
    }

    const result = await getAdminClient().from("account_profiles").insert({
      user_id: user.id,
      username,
      starting_latitude: body.startingLocation.latitude,
      starting_longitude: body.startingLocation.longitude,
    });
    if (result.error) {
      if (result.error.code === "23505") {
        return Response.json({ error: "That username is already in use." }, { status: 409 });
      }
      throw new Error("Account profile could not be created.");
    }
    return Response.json({ saved: true }, { status: 201, headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const { user } = await requireAuthenticatedUser();
    const body = await readJson(request);
    if (!isRecord(body) || !isCoordinates(body.startingLocation)) {
      return Response.json({ error: "A valid starting location is required." }, { status: 400 });
    }
    const result = await getAdminClient()
      .from("account_profiles")
      .update({
        starting_latitude: body.startingLocation.latitude,
        starting_longitude: body.startingLocation.longitude,
        updated_at: new Date().toISOString(),
      })
      .eq("user_id", user.id)
      .select("user_id")
      .maybeSingle();
    if (result.error) throw new Error("Starting location could not be updated.");
    if (!result.data) return Response.json({ error: "Account profile not found." }, { status: 404 });
    return Response.json({ saved: true }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
