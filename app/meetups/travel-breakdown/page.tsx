"use client";

import Link from "next/link";

import type { TransportMode } from "@/types/prototype";

import { MeetupHeader } from "../_components/meetup-header";
import { Avatar, ScoreRing } from "../_components/prototype-ui";
import { useMeetupFlow } from "../_state/MeetupFlowProvider";

const TRANSPORT_LABELS: Record<TransportMode, string> = {
  "public-transport": "Train + walk",
  driving: "Driving",
  walking: "Walking",
  cycling: "Cycling",
};

export default function TravelBreakdownPage() {
  const { state } = useMeetupFlow();
  const recommendation = state.recommendations.find((item) => item.id === state.selectedRecommendationId) ?? state.recommendations[0];
  const journeyTimes = recommendation.journeys.map((journey) => journey.minutes);

  return (
    <div className="min-h-screen bg-zinc-50">
      <MeetupHeader backHref="/meetups/recommendations" />
      <main className="mx-auto w-full max-w-5xl px-5 py-8 sm:px-8 sm:py-10">
        <p className="text-sm font-semibold tracking-wide text-blue-600">{state.draft.name.toUpperCase()}</p>
        <div className="mt-1 flex flex-col justify-between gap-4 sm:flex-row sm:items-start"><div><h1 className="text-3xl font-semibold text-zinc-900">Travel breakdown</h1><p className="mt-2 text-zinc-500">{recommendation.name} · {recommendation.dayLabel}, {recommendation.dateLabel} · {recommendation.startTime}</p></div><div className="flex items-center gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-3"><ScoreRing score={recommendation.score} /><div><p className="text-xs font-medium tracking-wide text-zinc-400">MEETSCORE</p><p className="text-sm font-medium text-zinc-700">Best overall balance</p></div></div></div>

        <div className="mt-7 grid gap-6 lg:grid-cols-[1.35fr_.65fr]">
          <section aria-labelledby="journeys-heading" className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6"><h2 id="journeys-heading" className="font-semibold text-zinc-900">Member journeys</h2><p className="mt-1 text-sm text-zinc-500">Presentation data for this prototype—not live routing estimates.</p><ul className="mt-4 divide-y divide-zinc-100">{recommendation.journeys.map((journey) => {
            const participant = state.participants.find((item) => item.id === journey.participantId);
            if (!participant) return null;
            return <li key={journey.participantId} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"><div className="flex items-center gap-3"><Avatar participant={participant} /><div><p className="text-sm font-medium text-zinc-900">{participant.name}</p><p className="text-xs text-zinc-500">From {journey.origin}</p></div></div><div className="flex items-center justify-between gap-6 pl-13 sm:pl-0"><span className="text-sm text-zinc-600">{TRANSPORT_LABELS[journey.transport]}</span><strong className="text-sm text-zinc-900">{journey.minutes} min</strong></div></li>;
          })}</ul></section>

          <div className="space-y-5">
            <section aria-labelledby="summary-heading" className="rounded-2xl border border-zinc-200 bg-white p-5"><h2 id="summary-heading" className="font-semibold text-zinc-900">Travel summary</h2><dl className="mt-4 grid grid-cols-3 gap-2 text-center"><div className="rounded-xl bg-zinc-50 p-3"><dt className="text-xs text-zinc-500">Average</dt><dd className="mt-1 font-semibold text-zinc-900">{recommendation.averageTravelMinutes}m</dd></div><div className="rounded-xl bg-zinc-50 p-3"><dt className="text-xs text-zinc-500">Longest</dt><dd className="mt-1 font-semibold text-zinc-900">{Math.max(...journeyTimes)}m</dd></div><div className="rounded-xl bg-zinc-50 p-3"><dt className="text-xs text-zinc-500">Shortest</dt><dd className="mt-1 font-semibold text-zinc-900">{Math.min(...journeyTimes)}m</dd></div></dl></section>
            <section aria-labelledby="score-heading" className="rounded-2xl border border-zinc-200 bg-white p-5"><h2 id="score-heading" className="font-semibold text-zinc-900">Why it scores well</h2><ul className="mt-4 space-y-4">{recommendation.scoreFactors.map((factor) => <li key={factor.label}><div className="flex items-center justify-between text-sm"><span className="font-medium text-zinc-800">{factor.label}</span><span className="text-blue-700">{factor.weight}%</span></div><div className="mt-1.5 h-1.5 rounded-full bg-zinc-100"><div className="h-full rounded-full bg-blue-500" style={{ width: `${factor.weight * 3}%` }} /></div><p className="mt-1 text-xs leading-5 text-zinc-500">{factor.description}</p></li>)}</ul></section>
          </div>
        </div>

        <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between"><Link href="/meetups/recommendations" className="rounded-lg border border-zinc-300 px-5 py-2.5 text-center text-sm font-medium text-zinc-700 hover:bg-white">← Back to results</Link><Link href="/meetups/vote" className="rounded-lg bg-blue-600 px-5 py-2.5 text-center text-sm font-medium text-white hover:bg-blue-700">Vote for {recommendation.name} →</Link></div>
      </main>
    </div>
  );
}
