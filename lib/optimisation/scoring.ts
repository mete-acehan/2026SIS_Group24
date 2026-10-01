import { summariseTravelTimes } from "./fairness";
import type { TravelStats } from "../../types/travel";

export type ScoringWeights = {
  // Penalises the single worst journey (nobody should be stuck travelling far).
  maxTravel: number;
  // Penalises total effort across the group.
  averageTravel: number;
  // Penalises uneven journeys (standard deviation of travel times).
  spread: number;
};

export const DEFAULT_SCORING_WEIGHTS: ScoringWeights = {
  maxTravel: 0.4,
  averageTravel: 0.4,
  spread: 0.2,
};

// A weighted cost of this many minutes maps to a MeetScore of 0.
const ZERO_SCORE_COST_MINUTES = 90;

export type ScoringOptions = {
  weights?: ScoringWeights;
  // Each minute over this limit, per participant, is added to the cost.
  maxTravelMinutes?: number;
};

export type TravelScore = {
  stats: TravelStats;
  // Weighted cost in minutes; lower is better.
  cost: number;
  // 0-100, higher is better.
  meetScore: number;
};

export function scoreTravelTimes(
  durationsMinutes: number[],
  { weights = DEFAULT_SCORING_WEIGHTS, maxTravelMinutes }: ScoringOptions = {},
): TravelScore {
  const stats = summariseTravelTimes(durationsMinutes);
  const totalWeight = weights.maxTravel + weights.averageTravel + weights.spread;
  const weightedCost =
    (weights.maxTravel * stats.maxMinutes +
      weights.averageTravel * stats.averageMinutes +
      weights.spread * stats.standardDeviationMinutes) /
    totalWeight;
  const overLimitPenalty =
    maxTravelMinutes === undefined
      ? 0
      : durationsMinutes.reduce(
          (total, duration) => total + Math.max(0, duration - maxTravelMinutes),
          0,
        );
  const cost = weightedCost + overLimitPenalty;

  return {
    stats,
    cost,
    meetScore: Math.round(
      100 * Math.min(1, Math.max(0, 1 - cost / ZERO_SCORE_COST_MINUTES)),
    ),
  };
}

export function compareTravelScores(a: TravelScore, b: TravelScore): number {
  return a.cost - b.cost || a.stats.maxMinutes - b.stats.maxMinutes;
}
