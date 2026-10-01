import type { TravelStats } from "../../types/travel";

export function summariseTravelTimes(durationsMinutes: number[]): TravelStats {
  if (durationsMinutes.length === 0) {
    throw new Error("Cannot summarise an empty list of travel times.");
  }

  const count = durationsMinutes.length;
  const averageMinutes =
    durationsMinutes.reduce((total, duration) => total + duration, 0) / count;
  const maxMinutes = Math.max(...durationsMinutes);
  const minMinutes = Math.min(...durationsMinutes);
  const variance =
    durationsMinutes.reduce(
      (total, duration) => total + (duration - averageMinutes) ** 2,
      0,
    ) / count;

  return {
    averageMinutes,
    maxMinutes,
    minMinutes,
    rangeMinutes: maxMinutes - minMinutes,
    standardDeviationMinutes: Math.sqrt(variance),
  };
}
