import { randomUUID } from "node:crypto";
import {
  createCapabilityToken,
  hashCapabilityToken,
} from "./capabilities";
import {
  ApiError,
  getAdminClient,
  isRecord,
  isTransportMode,
  parsePreferences,
  type MeetingPreferences,
  type MeetingPurpose,
  type TransportMode,
} from "./shared";

type CreateMeetingInput = {
  title: string;
  purpose: MeetingPurpose;
  customPurpose: string | null;
  startsAt: string;
  endsAt: string;
  availabilityStartsAt: string;
  availabilityEndsAt: string;
  durationMinutes: number;
  transportMode: TransportMode;
  maxTravelMinutes: number | null;
  preferences: MeetingPreferences;
  organizerName: string;
  invitees: string[];
};

export type CreatedParticipant = {
  id: string;
  displayName: string;
  organizer: boolean;
  inviteToken: string;
  inviteUrl: string;
};

function requiredText(
  value: unknown,
  field: string,
  maximumLength: number,
): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new ApiError(`${field} is required.`, 400);
  }
  const normalized = value.trim();
  if (normalized.length > maximumLength) {
    throw new ApiError(`${field} must be ${maximumLength} characters or fewer.`, 400);
  }
  return normalized;
}

export function validateCreateMeeting(input: unknown): CreateMeetingInput {
  if (!isRecord(input)) throw new ApiError("Request body must be an object.", 400);

  const purposes = new Set<MeetingPurpose>([
    "study",
    "work",
    "presentation",
    "casual",
    "custom",
  ]);
  if (typeof input.purpose !== "string" || !purposes.has(input.purpose as MeetingPurpose)) {
    throw new ApiError("purpose must be study, work, presentation, casual, or custom.", 400);
  }
  if (!isTransportMode(input.transportMode)) {
    throw new ApiError("A supported transportMode is required.", 400);
  }

  const title = requiredText(input.title, "title", 120);
  const organizerName = requiredText(input.organizerName, "organizerName", 80);
  const purpose = input.purpose as MeetingPurpose;
  const customPurpose =
    purpose === "custom" ? requiredText(input.customPurpose, "customPurpose", 80) : null;

  const durationMinutes = input.durationMinutes;
  if (
    typeof durationMinutes !== "number" ||
    ![30, 60, 90, 120, 150, 180, 210].includes(durationMinutes)
  ) {
    throw new ApiError("durationMinutes must be a supported 30-minute increment.", 400);
  }

  const availabilityStartsAt = input.availabilityStartsAt ?? input.startsAt;
  const availabilityEndsAt = input.availabilityEndsAt ?? input.endsAt;
  if (
    typeof availabilityStartsAt !== "string" ||
    !Number.isFinite(Date.parse(availabilityStartsAt)) ||
    typeof availabilityEndsAt !== "string" ||
    !Number.isFinite(Date.parse(availabilityEndsAt)) ||
    Date.parse(availabilityEndsAt) - Date.parse(availabilityStartsAt) < durationMinutes * 60_000 ||
    Date.parse(availabilityEndsAt) - Date.parse(availabilityStartsAt) > 31 * 24 * 60 * 60_000
  ) {
    throw new ApiError(
      "The availability window must be valid, at least as long as the meeting, and no longer than 31 days.",
      400,
    );
  }

  let maxTravelMinutes: number | null = null;
  if (input.maxTravelMinutes !== undefined && input.maxTravelMinutes !== null) {
    if (
      typeof input.maxTravelMinutes !== "number" ||
      !Number.isInteger(input.maxTravelMinutes) ||
      input.maxTravelMinutes < 1 ||
      input.maxTravelMinutes > 360
    ) {
      throw new ApiError("maxTravelMinutes must be an integer between 1 and 360.", 400);
    }
    maxTravelMinutes = input.maxTravelMinutes;
  }

  const preferences = parsePreferences(input.preferences);
  if (!preferences) throw new ApiError("preferences must contain boolean values.", 400);

  let invitees: string[] = [];
  if (input.invitees !== undefined) {
    if (!Array.isArray(input.invitees) || input.invitees.length > 29) {
      throw new ApiError("invitees must be an array of at most 29 names.", 400);
    }
    invitees = input.invitees.map((name, index) =>
      requiredText(name, `invitees[${index}]`, 80),
    );
  }

  return {
    title,
    purpose,
    customPurpose,
    startsAt: new Date(availabilityStartsAt).toISOString(),
    endsAt: new Date(Date.parse(availabilityStartsAt) + durationMinutes * 60_000).toISOString(),
    availabilityStartsAt: new Date(availabilityStartsAt).toISOString(),
    availabilityEndsAt: new Date(availabilityEndsAt).toISOString(),
    durationMinutes,
    transportMode: input.transportMode,
    maxTravelMinutes,
    preferences,
    organizerName,
    invitees,
  };
}

export async function createMeeting(
  input: CreateMeetingInput,
  requestUrl: string,
): Promise<{ meetingId: string; organizerToken: string; participants: CreatedParticipant[] }> {
  const meetingId = randomUUID();
  const organizerToken = createCapabilityToken();
  const participantInputs = [input.organizerName, ...input.invitees].map(
    (displayName, index) => {
      const inviteToken = createCapabilityToken();
      const id = randomUUID();
      const inviteUrl = new URL(`/meetings/${meetingId}#invite=${inviteToken}`, requestUrl);
      return {
        id,
        displayName,
        organizer: index === 0,
        transportMode: input.transportMode,
        inviteToken,
        inviteUrl: inviteUrl.toString(),
        invite_token_hash: hashCapabilityToken(inviteToken),
      };
    },
  );

  const admin = getAdminClient();
  const result = await admin.rpc("create_meeting_with_participants", {
    p_meeting: {
      id: meetingId,
      title: input.title,
      purpose: input.purpose,
      custom_purpose: input.customPurpose,
      starts_at: input.startsAt,
      ends_at: input.endsAt,
      availability_starts_at: input.availabilityStartsAt,
      availability_ends_at: input.availabilityEndsAt,
      duration_minutes: input.durationMinutes,
      transport_mode: input.transportMode,
      max_travel_minutes: input.maxTravelMinutes,
      preferences: input.preferences,
      organizer_token_hash: hashCapabilityToken(organizerToken),
    },
    p_participants: participantInputs.map((participant) => ({
      id: participant.id,
      display_name: participant.displayName,
      organizer: participant.organizer,
      invite_token_hash: participant.invite_token_hash,
      transport_mode: participant.transportMode,
    })),
  });

  if (result.error) {
    console.error("Meeting creation failed:", result.error.code ?? "unknown");
    throw new ApiError("Meeting could not be created.", 503);
  }

  return {
    meetingId,
    organizerToken,
    participants: participantInputs.map(
      ({ id, displayName, organizer, inviteToken, inviteUrl }) => ({
        id,
        displayName,
        organizer,
        inviteToken,
        inviteUrl,
      }),
    ),
  };
}
