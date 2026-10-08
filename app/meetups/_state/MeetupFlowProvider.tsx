"use client";

import {
  createContext,
  useContext,
  useReducer,
  type Dispatch,
  type ReactNode,
} from "react";

import { createDemoFixture } from "@/lib/demo/convene-demo";
import type {
  LocationSelection,
  MeetingPreferences,
  MeetupDraft,
  MeetupFlowState,
  AvailabilityDay,
  ParticipantStatus,
} from "@/types/prototype";

type MeetupFlowAction =
  | { type: "save-draft"; draft: MeetupDraft }
  | { type: "toggle-availability"; slotId: string }
  | { type: "clear-availability" }
  | { type: "save-locations"; locations: LocationSelection[] }
  | { type: "save-preferences"; preferences: MeetingPreferences }
  | { type: "set-participant-status"; participantId: string; status: ParticipantStatus }
  | { type: "select-recommendation"; recommendationId: string }
  | { type: "cast-vote"; participantId: string; recommendationId: string }
  | { type: "confirm-recommendation"; recommendationId: string };

type MeetupFlowContextValue = {
  state: MeetupFlowState;
  dispatch: Dispatch<MeetupFlowAction>;
};

const MeetupFlowContext = createContext<MeetupFlowContextValue | null>(null);

function meetupFlowReducer(state: MeetupFlowState, action: MeetupFlowAction): MeetupFlowState {
  switch (action.type) {
    case "save-draft": {
      const availabilityDays = getAvailabilityDays(action.draft);
      const validDayIds = new Set(availabilityDays.map((day) => day.id));
      return {
        ...state,
        draft: action.draft,
        availabilityDays,
        selectedAvailability: state.selectedAvailability.filter((slotId) =>
          [...validDayIds].some((dayId) => slotId.startsWith(`${dayId}-`)),
        ),
      };
    }
    case "toggle-availability": {
      const selected = state.selectedAvailability.includes(action.slotId);
      return {
        ...state,
        selectedAvailability: selected
          ? state.selectedAvailability.filter((slot) => slot !== action.slotId)
          : [...state.selectedAvailability, action.slotId],
      };
    }
    case "clear-availability":
      return { ...state, selectedAvailability: [] };
    case "save-locations":
      return { ...state, locations: action.locations };
    case "save-preferences":
      return { ...state, preferences: action.preferences };
    case "set-participant-status":
      return {
        ...state,
        participants: state.participants.map((participant) =>
          participant.id === action.participantId
            ? { ...participant, status: action.status }
            : participant,
        ),
      };
    case "select-recommendation":
      return { ...state, selectedRecommendationId: action.recommendationId };
    case "cast-vote":
      return {
        ...state,
        selectedRecommendationId: action.recommendationId,
        votes: { ...state.votes, [action.participantId]: action.recommendationId },
      };
    case "confirm-recommendation":
      return {
        ...state,
        selectedRecommendationId: action.recommendationId,
        confirmedRecommendationId: action.recommendationId,
      };
    default:
      return state;
  }
}

function getAvailabilityDays(draft: MeetupDraft): AvailabilityDay[] {
  const firstDay = new Date(`${draft.earliestStart.slice(0, 10)}T00:00:00Z`);
  const lastDay = new Date(`${draft.latestEnd.slice(0, 10)}T00:00:00Z`);
  const days: AvailabilityDay[] = [];

  for (const date = new Date(firstDay); date <= lastDay; date.setUTCDate(date.getUTCDate() + 1)) {
    const weekday = new Intl.DateTimeFormat("en-AU", {
      weekday: "short",
      timeZone: "UTC",
    }).format(date);
    const dateLabel = new Intl.DateTimeFormat("en-AU", {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    }).format(date);

    days.push({
      id: `${weekday.toLowerCase()}-${date.getUTCDate()}`,
      weekday,
      date: dateLabel,
    });
  }

  return days;
}

export function MeetupFlowProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(meetupFlowReducer, undefined, createDemoFixture);

  return (
    <MeetupFlowContext.Provider value={{ state, dispatch }}>
      {children}
    </MeetupFlowContext.Provider>
  );
}

export function useMeetupFlow() {
  const value = useContext(MeetupFlowContext);
  if (!value) {
    throw new Error("useMeetupFlow must be used inside MeetupFlowProvider");
  }
  return value;
}
