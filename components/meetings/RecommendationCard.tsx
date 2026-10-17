"use client";

import type { ReactNode } from "react";

import { ScoreRing } from "@/app/meetups/_components/prototype-ui";
import type { Recommendation } from "@/types/prototype";

type RecommendationCardProps = {
  venue: Recommendation;
  venueRank: number;
  suitableTimes: Recommendation[];
  selectedTimeId: string;
  selected: boolean;
  onSelect: () => void;
  onSelectTime: (candidateId: string) => void;
  actions: ReactNode;
};

export function RecommendationCard({
  venue,
  venueRank,
  suitableTimes,
  selectedTimeId,
  selected,
  onSelect,
  onSelectTime,
  actions,
}: RecommendationCardProps) {
  return (
    <article
      onClick={onSelect}
      className={`cursor-pointer rounded-2xl border bg-white p-5 ${
        selected
          ? "border-blue-500 shadow-sm"
          : "border-zinc-200 hover:border-zinc-300"
      }`}
    >
      <button
        type="button"
        onClick={onSelect}
        aria-label={`Select ${venue.name}`}
        aria-pressed={selected}
        className="flex w-full items-start justify-between gap-4 text-left"
      >
        <span className="flex min-w-0 items-start gap-3">
          <span className="mt-0.5 flex size-6 flex-none items-center justify-center rounded-full bg-zinc-100 text-xs font-medium text-zinc-600">
            {venueRank}
          </span>
          <span className="min-w-0">
            <span className="block font-semibold text-zinc-900">{venue.name}</span>
            <span className="mt-0.5 block text-sm text-zinc-500">{venue.address}</span>
            <span className="block text-sm text-zinc-500">{suitableTimes.length} suitable {suitableTimes.length === 1 ? "time" : "times"}</span>
          </span>
        </span>
        <span className="flex-none text-center">
          <ScoreRing score={venue.score} />
          <span className="mt-1 block text-[11px] font-medium tracking-wide text-zinc-400">
            MeetScore
          </span>
        </span>
      </button>

      {selected ? (
        <fieldset className="mt-4">
          <legend className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Suitable times</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {suitableTimes.map((time) => (
              <button
                key={time.id}
                type="button"
                aria-pressed={time.id === selectedTimeId}
                onClick={(event) => {
                  event.stopPropagation();
                  onSelectTime(time.id);
                }}
                className={`min-h-11 rounded-lg border px-3 py-2 text-left text-sm ${
                  time.id === selectedTimeId
                    ? "border-blue-500 bg-blue-50 text-blue-800"
                    : "border-zinc-200 text-zinc-700 hover:bg-zinc-50"
                }`}
              >
                <span className="block font-medium">{time.dayLabel}, {time.dateLabel}</span>
                <span className="block text-xs">{time.startTime}–{time.endTime} · {time.availabilityLabel}</span>
              </button>
            ))}
          </div>
        </fieldset>
      ) : null}

      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-lg bg-zinc-50 px-3 py-2">
          <p className="text-[11px] font-medium tracking-wide text-zinc-400">AVG TRAVEL</p>
          <p className="text-sm font-semibold text-zinc-900">
            {venue.averageTravelMinutes} min
          </p>
        </div>
        <div className="rounded-lg bg-zinc-50 px-3 py-2">
          <p className="text-[11px] font-medium tracking-wide text-zinc-400">LONGEST</p>
          <p className="text-sm font-semibold text-zinc-900">
            {venue.longestTravelMinutes} min
          </p>
        </div>
      </div>

      <p className={`mt-3 flex items-center gap-1.5 text-sm font-medium ${venue.allAvailable ? "text-emerald-600" : "text-amber-600"}`}>
        <span className={`size-1.5 rounded-full ${venue.allAvailable ? "bg-emerald-500" : "bg-amber-400"}`} />
        {venue.availabilityLabel}
      </p>
      <p className="mt-2 text-sm font-medium text-zinc-700">
        {venue.votes} {venue.votes === 1 ? "vote" : "votes"}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {venue.tags.map((tag) => (
          <span key={tag} className="rounded-full border border-zinc-200 px-2.5 py-1 text-xs text-zinc-600">
            {tag}
          </span>
        ))}
      </div>
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">{actions}</div>
    </article>
  );
}
