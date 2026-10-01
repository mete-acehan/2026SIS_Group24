import {
  isCoordinates,
  isPlainObject,
  type ValidationError,
  type ValidationResult,
} from "./geocode";
import type { LocationInput } from "../../types/location";
import type {
  ActivityCategory,
  MeetupPreferences,
  MidpointRequest,
} from "../../types/midpoint";
import type { ParticipantInput } from "../../types/participant";
import type { TransportMode } from "../../types/travel";

const MIN_PARTICIPANTS = 2;
const MAX_PARTICIPANTS = 10;
const MAX_NAME_LENGTH = 80;
const MAX_TRAVEL_MINUTES_LIMIT = 300;

const TRANSPORT_MODES: TransportMode[] = [
  "public_transport",
  "walking",
  "driving",
  "cycling",
];
const ACTIVITY_CATEGORIES: ActivityCategory[] = ["coffee", "food", "activities", "other"];
const PREFERENCE_FLAGS = ["wheelchairAccessible", "openLate", "budgetFriendly"] as const;

export function validateMidpointRequest(input: unknown): ValidationResult<MidpointRequest> {
  if (!isPlainObject(input)) {
    return {
      ok: false,
      errors: [{ field: "body", message: "Request body must be an object." }],
    };
  }

  const errors: ValidationError[] = [];
  const participants = validateParticipants(input.participants, errors);
  const preferences = validatePreferences(input.preferences, errors);

  if (errors.length > 0 || !participants || !preferences) {
    return { ok: false, errors };
  }

  return { ok: true, data: { participants, preferences } };
}

function validateParticipants(
  value: unknown,
  errors: ValidationError[],
): ParticipantInput[] | null {
  if (
    !Array.isArray(value) ||
    value.length < MIN_PARTICIPANTS ||
    value.length > MAX_PARTICIPANTS
  ) {
    errors.push({
      field: "participants",
      message: `Participants must be an array of ${MIN_PARTICIPANTS} to ${MAX_PARTICIPANTS} entries.`,
    });
    return null;
  }

  const participants: ParticipantInput[] = [];

  value.forEach((entry, index) => {
    const field = `participants[${index}]`;

    if (!isPlainObject(entry)) {
      errors.push({ field, message: "Participant must be an object." });
      return;
    }

    const name = typeof entry.name === "string" ? entry.name.trim() : "";

    if (name.length === 0 || name.length > MAX_NAME_LENGTH) {
      errors.push({
        field: `${field}.name`,
        message: `Name is required and must be at most ${MAX_NAME_LENGTH} characters.`,
      });
    }

    const location = validateLocation(entry.location, `${field}.location`, errors);
    const transportMode = entry.transportMode;

    if (transportMode !== undefined && !isTransportMode(transportMode)) {
      errors.push({
        field: `${field}.transportMode`,
        message: `Transport mode must be one of: ${TRANSPORT_MODES.join(", ")}.`,
      });
    }

    if (location) {
      participants.push({
        name,
        location,
        transportMode: isTransportMode(transportMode) ? transportMode : undefined,
      });
    }
  });

  return participants;
}

function validateLocation(
  value: unknown,
  field: string,
  errors: ValidationError[],
): LocationInput | null {
  if (!isPlainObject(value)) {
    errors.push({ field, message: "Location must be an object." });
    return null;
  }

  const query = typeof value.query === "string" ? value.query.trim() : "";

  if (query.length === 0) {
    errors.push({ field: `${field}.query`, message: "Location query is required." });
    return null;
  }

  if (value.coordinates === undefined) {
    return { query };
  }

  if (!isCoordinates(value.coordinates)) {
    errors.push({
      field: `${field}.coordinates`,
      message: "Coordinates must include valid latitude and longitude numbers.",
    });
    return null;
  }

  return {
    query,
    coordinates: {
      latitude: value.coordinates.latitude,
      longitude: value.coordinates.longitude,
    },
  };
}

function validatePreferences(
  value: unknown,
  errors: ValidationError[],
): MeetupPreferences | null {
  if (value === undefined) {
    return { transportMode: "public_transport" };
  }

  if (!isPlainObject(value)) {
    errors.push({ field: "preferences", message: "Preferences must be an object." });
    return null;
  }

  const preferences: MeetupPreferences = { transportMode: "public_transport" };

  if (value.transportMode !== undefined) {
    if (isTransportMode(value.transportMode)) {
      preferences.transportMode = value.transportMode;
    } else {
      errors.push({
        field: "preferences.transportMode",
        message: `Transport mode must be one of: ${TRANSPORT_MODES.join(", ")}.`,
      });
    }
  }

  if (value.activityCategory !== undefined) {
    if (ACTIVITY_CATEGORIES.includes(value.activityCategory as ActivityCategory)) {
      preferences.activityCategory = value.activityCategory as ActivityCategory;
    } else {
      errors.push({
        field: "preferences.activityCategory",
        message: `Activity category must be one of: ${ACTIVITY_CATEGORIES.join(", ")}.`,
      });
    }
  }

  if (value.dateTime !== undefined) {
    if (typeof value.dateTime === "string" && Number.isFinite(Date.parse(value.dateTime))) {
      preferences.dateTime = value.dateTime;
    } else {
      errors.push({
        field: "preferences.dateTime",
        message: "Date/time must be an ISO 8601 string.",
      });
    }
  }

  if (value.maxTravelMinutes !== undefined) {
    const maxTravelMinutes = value.maxTravelMinutes;

    if (
      typeof maxTravelMinutes === "number" &&
      Number.isInteger(maxTravelMinutes) &&
      maxTravelMinutes >= 1 &&
      maxTravelMinutes <= MAX_TRAVEL_MINUTES_LIMIT
    ) {
      preferences.maxTravelMinutes = maxTravelMinutes;
    } else {
      errors.push({
        field: "preferences.maxTravelMinutes",
        message: `Max travel minutes must be an integer between 1 and ${MAX_TRAVEL_MINUTES_LIMIT}.`,
      });
    }
  }

  for (const flag of PREFERENCE_FLAGS) {
    if (value[flag] === undefined) {
      continue;
    }

    if (typeof value[flag] === "boolean") {
      preferences[flag] = value[flag];
    } else {
      errors.push({ field: `preferences.${flag}`, message: `${flag} must be a boolean.` });
    }
  }

  return preferences;
}

function isTransportMode(value: unknown): value is TransportMode {
  return TRANSPORT_MODES.includes(value as TransportMode);
}
