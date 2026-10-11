"use client";

import Link from "next/link";

import type { TransportMode } from "@/types/travel";
import { presentParticipant, presentRecommendation } from "@/lib/meetings/presentation";

import { MeetupHeader } from "../_components/meetup-header";
import { Avatar, ScoreRing } from "../_components/prototype-ui";
import { useMeetupFlow } from "../_state/MeetupFlowProvider";
import { useMeetingSnapshot } from "../_state/useMeetingSnapshot";

const TRANSPORT_LABELS: Record<TransportMode, string> = {
  public_transport: "Public transport",
  driving: "Driving",
  walking: "Walking",
  cycling: "Cycling",
};

export default function TravelBreakdownPage() {
  const { state, session } = useMeetupFlow();
  const { data, loading, error } = useMeetingSnapshot();
  const candidate = data?.recommendations.find((item) => item.id === session?.selectedCandidateId) ?? data?.recommendations[0];
  const recommendation = candidate && data?.meeting
    ? presentRecommendation(candidate, data.meeting, data.responses.responded)
    : null;
  const participants = data?.participants.map(presentParticipant) ?? [];
  const journeyTimes = recommendation?.journeys.map((journey) => journey.minutes) ?? [];

  return (
    <div className="min-h-screen bg-zinc-50">
      <MeetupHeader backHref="/meetups/recommendations" />
      <main className="mx-auto w-full max-w-5xl px-5 py-8 sm:px-8 sm:py-10">
        {loading ? <p role="status" className="text-zinc-600">Loading travel details…</p> : null}
        {error ? <p role="alert" className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p> : null}
        {!recommendation ? (
          <section className="mt-5 rounded-xl bg-white p-6 text-zinc-700">
            No recommendation is available yet. <Link href="/meetups/recommendations" className="text-blue-700 underline">Return to results</Link>
          </section>
        ) : (
          <>
            <p className="text-sm font-semibold tracking-wide text-blue-600">{(data?.meeting.title ?? state.draft.name).toUpperCase()}</p>
            <div className="mt-1 flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
              <div><h1 className="text-3xl font-semibold text-zinc-900">Travel breakdown</h1><p className="mt-2 text-zinc-500">{recommendation.name} · {recommendation.dayLabel}, {recommendation.dateLabel} · {recommendation.startTime}</p></div>
              <div className="flex items-center gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-3"><ScoreRing score={recommendation.score} /><div><p className="text-xs font-medium tracking-wide text-zinc-400">MEETSCORE</p><p className="text-sm font-medium text-zinc-700">Fairness score</p></div></div>
            </div>

            <div className="mt-7 grid gap-6 lg:grid-cols-[1.35fr_.65fr]">
              <section aria-labelledby="journeys-heading" className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6">
                <h2 id="journeys-heading" className="font-semibold text-zinc-900">Member journeys</h2>
                <p className="mt-1 text-sm text-zinc-500">Valhalla travel estimates for members available at this meeting time.</p>
                {recommendation.journeys.length ? <ul className="mt-4 divide-y divide-zinc-100">{recommendation.journeys.map((journey) => {
                  const participant = participants.find((item) => item.id === journey.participantId);
                  if (!participant) return null;
                  const transport = data?.participants.find((item) => item.id === journey.participantId)?.transportMode ?? "public_transport";
                  return <li key={journey.participantId} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"><div className="flex items-center gap-3"><Avatar participant={participant} /><div><p className="text-sm font-medium text-zinc-900">{participant.name}</p><p className="text-xs text-zinc-500">{participant.origin}</p></div></div><div className="flex items-center justify-between gap-6 pl-13 sm:pl-0"><span className="text-sm text-zinc-600">{TRANSPORT_LABELS[transport]}</span><strong className="text-sm text-zinc-900">{journey.minutes} min</strong></div></li>;
                })}</ul> : <p className="mt-4 text-sm text-zinc-500">No travel legs were returned for this recommendation.</p>}
              </section>
              <div className="space-y-5">
                <section aria-labelledby="summary-heading" className="rounded-2xl border border-zinc-200 bg-white p-5"><h2 id="summary-heading" className="font-semibold text-zinc-900">Travel summary</h2><dl className="mt-4 grid grid-cols-3 gap-2 text-center"><div className="rounded-xl bg-zinc-50 p-3"><dt className="text-xs text-zinc-500">Average</dt><dd className="mt-1 font-semibold text-zinc-900">{recommendation.averageTravelMinutes}m</dd></div><div className="rounded-xl bg-zinc-50 p-3"><dt className="text-xs text-zinc-500">Longest</dt><dd className="mt-1 font-semibold text-zinc-900">{recommendation.longestTravelMinutes}m</dd></div><div className="rounded-xl bg-zinc-50 p-3"><dt className="text-xs text-zinc-500">Shortest</dt><dd className="mt-1 font-semibold text-zinc-900">{journeyTimes.length ? Math.min(...journeyTimes) : "—"}{journeyTimes.length ? "m" : ""}</dd></div></dl></section>
                <section aria-labelledby="score-heading" className="rounded-2xl border border-zinc-200 bg-white p-5"><h2 id="score-heading" className="font-semibold text-zinc-900">How this is ranked</h2><p className="mt-3 text-sm leading-6 text-zinc-600">Options are ranked first by how many respondents can attend, then by the group&apos;s longest and average travel times. The fairness score summarizes those travel burdens.</p><p className="mt-3 text-sm font-medium text-blue-700">{recommendation.availabilityLabel}</p></section>
              </div>
            </div>

            <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between"><Link href="/meetups/recommendations" className="rounded-lg border border-zinc-300 px-5 py-2.5 text-center text-sm font-medium text-zinc-700 hover:bg-white">← Back to results</Link><Link href="/meetups/vote" className="rounded-lg bg-blue-600 px-5 py-2.5 text-center text-sm font-medium text-white hover:bg-blue-700">Vote for {recommendation.name} →</Link></div>
          </>
        )}
      </main>
    </div>
  );
}
