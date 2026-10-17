import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import {
  ApiError,
  getAdminClient,
  getBearerToken,
} from "./shared";
import { requireAuthenticatedUser } from "@/lib/supabase/server";

export type MeetingCapability =
  | { kind: "organizer"; userId?: string; participantId?: string }
  | { kind: "participant"; participantId: string; userId?: string };

export function createCapabilityToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashCapabilityToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function tokenMatches(token: string, storedHash: string): boolean {
  const actual = Buffer.from(hashCapabilityToken(token), "hex");
  const expected = Buffer.from(storedHash, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export async function authorizeMeeting(
  request: Request,
  meetingId: string,
): Promise<MeetingCapability> {
  const token = getBearerToken(request);
  const admin = getAdminClient();
  if (!token) {
    const { user } = await requireAuthenticatedUser();
    const [meetingResult, participantResult] = await Promise.all([
      admin
        .from("meetings")
        .select("owner_user_id")
        .eq("id", meetingId)
        .maybeSingle(),
      admin
        .from("meeting_participants")
        .select("id")
        .eq("meeting_id", meetingId)
        .eq("user_id", user.id)
        .maybeSingle(),
    ]);
    if (meetingResult.error || participantResult.error) {
      throw new Error("Supabase database request failed.");
    }
    if (!meetingResult.data) throw new ApiError("Meeting not found.", 404);
    if (
      meetingResult.data.owner_user_id !== user.id &&
      !participantResult.data
    ) {
      throw new ApiError("You do not have access to this meeting.", 403);
    }
    if (meetingResult.data.owner_user_id === user.id) {
      return {
        kind: "organizer",
        userId: user.id,
        participantId: participantResult.data?.id,
      };
    }
    if (!participantResult.data) {
      throw new ApiError("You do not have access to this meeting.", 403);
    }
    return {
      kind: "participant",
      participantId: participantResult.data.id,
      userId: user.id,
    };
  }

  const meetingResult = await admin
    .from("meetings")
    .select("organizer_token_hash")
    .eq("id", meetingId)
    .maybeSingle();

  if (meetingResult.error) throw new Error("Supabase database request failed.");
  const meeting = meetingResult.data;
  if (!meeting) throw new ApiError("Meeting not found.", 404);
  if (tokenMatches(token, meeting.organizer_token_hash)) {
    return { kind: "organizer" };
  }

  const participantResult = await admin
    .from("meeting_participants")
    .select("id, invite_token_hash")
    .eq("meeting_id", meetingId)
    .eq("invite_token_hash", hashCapabilityToken(token))
    .maybeSingle();

  if (participantResult.error) throw new Error("Supabase database request failed.");
  const participant = participantResult.data;
  if (!participant || !tokenMatches(token, participant.invite_token_hash)) {
    throw new ApiError("Invalid meeting access token.", 403);
  }
  return { kind: "participant", participantId: participant.id };
}

export async function requireOrganizer(
  request: Request,
  meetingId: string,
): Promise<void> {
  const capability = await authorizeMeeting(request, meetingId);
  if (capability.kind !== "organizer") {
    throw new ApiError("Only the meeting organizer can perform this action.", 403);
  }
}

export function requireRpcSuccess(result: {
  data: unknown;
  error: { message: string; code?: string } | null;
}): void {
  if (result.error) {
    console.error("Meeting database operation failed:", result.error.code ?? "unknown");
    if (result.error.code === "P0001") {
      throw new ApiError("The meeting is not in a state that allows this action.", 409);
    }
    if (result.error.code === "22P02") {
      throw new ApiError("A meeting identifier is invalid.", 400);
    }
    throw new ApiError("Meeting storage is unavailable.", 503);
  }
}
