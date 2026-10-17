import type { MeetupDraft } from "@/types/prototype";

const SESSION_STORAGE_KEY = "convene:active-meeting";

export type MeetingInvite = {
  id: string;
  name: string;
  organizer: boolean;
  inviteToken: string;
  inviteUrl: string;
};

export type MeetingSession = {
  meetingId: string;
  organizerToken: string;
  organizerInvite: MeetingInvite;
  invites: MeetingInvite[];
  draft: MeetupDraft;
  selectedAvailability: string[];
  locationQuery: string;
  coordinates: { latitude: number; longitude: number } | null;
  transportMode: "public_transport" | "walking" | "driving" | "cycling";
  preferences: {
    activityCategory?: "coffee" | "food" | "activities" | "other";
    wheelchairAccessible: boolean;
    openLate: boolean;
    budgetFriendly: boolean;
    maxTravelMinutes: number | null;
  };
  selectedCandidateId: string;
};

export type MeetingParticipantData = {
  id: string;
  userId?: string | null;
  name: string;
  organizer: boolean;
  responseStatus: "invited" | "responded";
  approximateLocation: { latitude: number; longitude: number } | null;
  exactLocation: { latitude: number; longitude: number } | null;
  transportMode: MeetingSession["transportMode"] | null;
  preferences: ParticipantPreferences;
  availability: string[];
  votedCandidateId: string | null;
};

export type ParticipantPreferences = {
  activityCategory?: "coffee" | "food" | "activities" | "other";
  wheelchairAccessible?: boolean;
  openLate?: boolean;
  budgetFriendly?: boolean;
  maxTravelMinutes?: number | null;
};

export type MeetingCandidateData = {
  id: string;
  rank: number;
  fairnessScore: number;
  averageTravelMinutes: number;
  longestTravelMinutes: number;
  scheduledStartsAt: string;
  availableParticipantIds: string[];
  votes: number;
  votedBy: string[];
  travelByMember: Array<{
    participantId: string;
    name: string;
    transportMode: MeetingSession["transportMode"];
    durationMinutes: number;
    distanceMeters: number;
  }>;
  venue: {
    id: string;
    name: string;
    category: string;
    activityCategory: "coffee" | "food" | "activities" | "other";
    location: { latitude: number; longitude: number };
    wheelchairAccessible: boolean | null;
    budgetFriendly: boolean | null;
    openingHours: string | null;
    tags: Record<string, unknown>;
  };
};

export type MeetingData = {
  meeting: {
    id: string;
    title: string;
    purpose: string;
    customPurpose: string | null;
    startsAt: string;
    endsAt: string;
    availabilityStartsAt: string;
    availabilityEndsAt: string;
    durationMinutes: number;
    transportMode: MeetingSession["transportMode"];
    maxTravelMinutes: number | null;
    preferences: Omit<ParticipantPreferences, "maxTravelMinutes">;
    status: "collecting_responses" | "recommendations_ready" | "voting" | "finalized" | "cancelled";
    finalCandidateId: string | null;
  };
  responses: { total: number; responded: number; waiting: number };
  currentParticipantId: string | null;
  isOrganizer: boolean;
  participants: MeetingParticipantData[];
  recommendations: MeetingCandidateData[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function readMeetingSession(): MeetingSession | null {
  let stored: string | null;
  try {
    stored = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
  } catch (error) {
    throw new Error("Meeting session storage is unavailable in this browser.", { cause: error });
  }
  if (!stored) return null;

  try {
    const parsed: unknown = JSON.parse(stored);
    if (
      !isRecord(parsed) ||
      typeof parsed.meetingId !== "string" ||
      typeof parsed.organizerToken !== "string" ||
      !isMeetingInvite(parsed.organizerInvite) ||
      !Array.isArray(parsed.invites) ||
      !parsed.invites.every(isMeetingInvite) ||
      !isMeetupDraft(parsed.draft) ||
      !Array.isArray(parsed.selectedAvailability) ||
      !parsed.selectedAvailability.every((slot) => typeof slot === "string") ||
      typeof parsed.locationQuery !== "string" ||
      (parsed.coordinates !== null &&
        (!isRecord(parsed.coordinates) ||
          typeof parsed.coordinates.latitude !== "number" ||
          typeof parsed.coordinates.longitude !== "number")) ||
      !isMeetingPreferences(parsed.preferences) ||
      !isTransportMode(parsed.transportMode) ||
      typeof parsed.selectedCandidateId !== "string"
    ) {
      throw new Error("The saved meeting session is invalid. Start a new meeting.");
    }
    return parsed as MeetingSession;
  } catch (error) {
    try {
      window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
    } catch (storageError) {
      throw new Error("The saved meeting session is invalid and could not be cleared.", {
        cause: storageError,
      });
    }
    throw error;
  }
}

export function saveMeetingSession(session: MeetingSession): void {
  try {
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch (error) {
    throw new Error("Meeting session could not be saved in this tab.", { cause: error });
  }
}

export function clearMeetingSession(): void {
  try {
    window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
  } catch (error) {
    throw new Error("Meeting session could not be cleared in this tab.", { cause: error });
  }
}

function isMeetingInvite(value: unknown): value is MeetingInvite {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    typeof value.organizer === "boolean" &&
    typeof value.inviteToken === "string" &&
    typeof value.inviteUrl === "string"
  );
}

function isMeetupDraft(value: unknown): value is MeetupDraft {
  return (
    isRecord(value) &&
    typeof value.name === "string" &&
    ["study", "work", "presentation", "casual", "custom"].includes(String(value.purpose)) &&
    typeof value.earliestStart === "string" &&
    typeof value.latestEnd === "string" &&
    typeof value.durationMinutes === "number" &&
    (value.customPurpose === undefined || typeof value.customPurpose === "string")
  );
}

function isMeetingPreferences(
  value: unknown,
): value is MeetingSession["preferences"] {
  return (
    isRecord(value) &&
    typeof value.wheelchairAccessible === "boolean" &&
    typeof value.openLate === "boolean" &&
    typeof value.budgetFriendly === "boolean" &&
    (value.maxTravelMinutes === null || typeof value.maxTravelMinutes === "number") &&
    (value.activityCategory === undefined ||
      ["coffee", "food", "activities", "other"].includes(String(value.activityCategory)))
  );
}

function isTransportMode(
  value: unknown,
): value is MeetingSession["transportMode"] {
  return ["public_transport", "walking", "driving", "cycling"].includes(String(value));
}

export async function meetingRequest<T>(
  path: string,
  token: string,
  init: RequestInit = {},
): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: {
      ...init.headers,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init.body ? { "Content-Type": "application/json" } : {}),
    },
    cache: "no-store",
  });
  const payload: unknown = await response.json();
  if (!response.ok) {
    const message =
      isRecord(payload) && typeof payload.error === "string"
        ? payload.error
        : "The meeting request could not be completed.";
    throw new Error(message);
  }
  return payload as T;
}

export function meetingInviteUrl(meetingId: string, inviteToken: string): string {
  return `${window.location.origin}/meetings/${encodeURIComponent(meetingId)}#invite=${encodeURIComponent(inviteToken)}`;
}
