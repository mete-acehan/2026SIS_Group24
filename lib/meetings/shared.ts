import { createAdminClient } from "@supabase/server/core";
import type { Database } from "./database.types";

export type TransportMode =
  | "public_transport"
  | "walking"
  | "driving"
  | "cycling";

export type MeetingPurpose =
  | "study"
  | "work"
  | "presentation"
  | "casual"
  | "custom";

export type MeetingPreferences = {
  activityCategory?: "coffee" | "food" | "activities" | "other";
  wheelchairAccessible?: boolean;
  openLate?: boolean;
  budgetFriendly?: boolean;
  maxTravelMinutes?: number | null;
};

export type Coordinates = {
  latitude: number;
  longitude: number;
};

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isTransportMode(value: unknown): value is TransportMode {
  return (
    value === "public_transport" ||
    value === "walking" ||
    value === "driving" ||
    value === "cycling"
  );
}

export function isCoordinates(value: unknown): value is Coordinates {
  if (!isRecord(value)) return false;
  return (
    typeof value.latitude === "number" &&
    Number.isFinite(value.latitude) &&
    value.latitude >= -90 &&
    value.latitude <= 90 &&
    typeof value.longitude === "number" &&
    Number.isFinite(value.longitude) &&
    value.longitude >= -180 &&
    value.longitude <= 180
  );
}

export function isUuid(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value,
    )
  );
}

export function parsePreferences(value: unknown): MeetingPreferences | null {
  if (value === undefined) return {};
  if (!isRecord(value)) return null;

  const preferences: MeetingPreferences = {};
  if (value.activityCategory !== undefined) {
    if (
      value.activityCategory !== "coffee" &&
      value.activityCategory !== "food" &&
      value.activityCategory !== "activities" &&
      value.activityCategory !== "other"
    ) {
      return null;
    }
    preferences.activityCategory = value.activityCategory;
  }
  for (const key of ["wheelchairAccessible", "openLate", "budgetFriendly"] as const) {
    if (value[key] !== undefined) {
      if (typeof value[key] !== "boolean") return null;
      preferences[key] = value[key];
    }
  }
  if (value.maxTravelMinutes !== undefined) {
    if (value.maxTravelMinutes === null) {
      preferences.maxTravelMinutes = null;
    } else if (
      typeof value.maxTravelMinutes !== "number" ||
      !Number.isInteger(value.maxTravelMinutes) ||
      value.maxTravelMinutes < 10 ||
      value.maxTravelMinutes > 90 ||
      value.maxTravelMinutes % 5 !== 0
    ) {
      return null;
    } else {
      preferences.maxTravelMinutes = value.maxTravelMinutes;
    }
  }
  return preferences;
}

export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new ApiError("Request body must be valid JSON.", 400);
  }
}

export function getAdminClient() {
  try {
    return createAdminClient<Database>();
  } catch {
    throw new ApiError("Meeting storage is not configured.", 503);
  }
}

export function apiErrorResponse(error: unknown): Response {
  if (error instanceof ApiError) {
    return Response.json({ error: error.message }, { status: error.status });
  }

  console.error(
    "Meeting API request failed:",
    error instanceof Error ? error.message : "Unknown error",
  );
  return Response.json({ error: "Internal server error." }, { status: 500 });
}

export function getBearerToken(request: Request): string | null {
  const authorization = request.headers.get("authorization");
  const match = authorization?.match(/^Bearer ([A-Za-z0-9_-]{40,})$/);
  return match?.[1] ?? null;
}
