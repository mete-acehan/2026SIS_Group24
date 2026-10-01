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
    case "save-draft":
      return { ...state, draft: action.draft };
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
