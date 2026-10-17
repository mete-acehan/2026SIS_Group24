import type { Coordinates } from "@/types/location";
import type { TransportMode } from "@/types/travel";

export type MeetupPurpose =
  | "study"
  | "work"
  | "presentation"
  | "casual"
  | "custom";

export type ParticipantStatus = "submitted" | "waiting";
export type LocationType = "home" | "work" | "campus" | "other";

export type MeetupDraft = {
  name: string;
  purpose: MeetupPurpose;
  customPurpose?: string;
  earliestStart: string;
  latestEnd: string;
  durationMinutes: number;
};

export type PrototypeParticipant = {
  id: string;
  name: string;
  initials: string;
  avatarClass: string;
  origin: string;
  coordinates: Coordinates | null;
  status: ParticipantStatus;
};

export type AvailabilityDay = {
  id: string;
  weekday: string;
  date: string;
};

export type LocationSelection = {
  dayId: string;
  locationType: LocationType;
  label: string;
  transport: TransportMode;
};

export type MeetingPreferences = {
  activityCategory?: "coffee" | "food" | "activities" | "other";
  wheelchairAccessible: boolean;
  openLate: boolean;
  budgetFriendly: boolean;
  maxTravelMinutes: number | null;
};

export type ParticipantJourney = {
  participantId: string;
  origin: string;
  transport: TransportMode;
  minutes: number;
};

export type ScoreFactor = {
  label: string;
  weight: number;
  description: string;
};

export type Recommendation = {
  id: string;
  venueId: string;
  rank: number;
  name: string;
  address: string;
  dayLabel: string;
  dateLabel: string;
  startTime: string;
  endTime: string;
  score: number;
  averageTravelMinutes: number;
  longestTravelMinutes: number;
  availabilityLabel: string;
  allAvailable: boolean;
  scheduledStartsAt: string;
  availableParticipantIds: string[];
  votes: number;
  tags: string[];
  coordinates: Coordinates;
  journeys: ParticipantJourney[];
  scoreFactors: ScoreFactor[];
};

export type MeetupFlowState = {
  draft: MeetupDraft;
  organizerId: string;
  currentParticipantId: string;
  participants: PrototypeParticipant[];
  availabilityDays: AvailabilityDay[];
  selectedAvailability: string[];
  locations: LocationSelection[];
  preferences: MeetingPreferences;
  recommendations: Recommendation[];
  selectedRecommendationId: string;
  votes: Record<string, string>;
  confirmedRecommendationId: string | null;
};
