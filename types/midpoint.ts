import type { GeocodedLocation } from "./location";
import type { ParticipantInput, ParticipantLocation } from "./participant";
import type { TransportMode, TravelEstimate } from "./travel";

export type ActivityCategory = "coffee" | "food" | "activities" | "other";

export type MeetupPreferences = {
  activityCategory?: ActivityCategory;
  transportMode: TransportMode;
  dateTime?: string;
  maxTravelMinutes?: number;
  wheelchairAccessible?: boolean;
  openLate?: boolean;
  budgetFriendly?: boolean;
};

export type MidpointRequest = {
  participants: ParticipantInput[];
  preferences: MeetupPreferences;
};

export type MeetingPointCandidate = {
  name: string;
  location: GeocodedLocation;
  fairnessScore?: number;
  travelEstimates?: TravelEstimate[];
};

export type MidpointResponse = {
  participants: ParticipantLocation[];
  recommendation: MeetingPointCandidate;
  alternatives: MeetingPointCandidate[];
};
