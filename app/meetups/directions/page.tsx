"use client";

import Link from "next/link";
import { useState } from "react";

import { MeetupHeader } from "../_components/meetup-header";
import { useMeetupFlow } from "../_state/MeetupFlowProvider";

export default function DirectionsPage() {
  const { state } = useMeetupFlow();
  const [feedback, setFeedback] = useState("");
  const recommendation = state.recommendations.find((item) => item.id === (state.confirmedRecommendationId ?? state.selectedRecommendationId)) ?? state.recommendations[0];
  const currentJourney = recommendation.journeys.find((journey) => journey.participantId === state.currentParticipantId) ?? recommendation.journeys[0];

  return (
    <div className="min-h-screen bg-zinc-50">
      <MeetupHeader backHref="/meetups/confirmed" />
      <main className="mx-auto w-full max-w-5xl px-5 py-8 sm:px-8 sm:py-10">
        <p className="text-sm font-semibold tracking-wide text-blue-600">{state.draft.name.toUpperCase()}</p><h1 className="mt-1 text-3xl font-semibold text-zinc-900">Directions to your meetup</h1><p className="mt-2 text-zinc-500">A presentation-ready route using the current demo participant&apos;s fixture location.</p>
        <div className="mt-7 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-amber-900"><strong>Leave by 4:08 PM</strong><span className="block text-sm text-amber-700 sm:ml-2 sm:inline">to arrive comfortably before the 4:30 PM start.</span></div>

        <div className="mt-5 grid gap-6 lg:grid-cols-[.72fr_1.28fr]">
          <div className="space-y-5">
            <section className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6"><div className="flex gap-4"><div className="flex flex-col items-center"><span className="mt-1 h-3 w-3 rounded-full border-2 border-blue-600 bg-white" /><span className="h-14 w-px bg-blue-200" /><span className="h-3 w-3 rounded-sm bg-blue-600" /></div><div className="flex-1"><div><p className="text-xs font-medium tracking-wide text-zinc-400">FROM</p><p className="font-medium text-zinc-900">{currentJourney.origin}</p></div><div className="mt-7"><p className="text-xs font-medium tracking-wide text-zinc-400">TO</p><p className="font-medium text-zinc-900">{recommendation.name}</p><p className="text-sm text-zinc-500">{recommendation.address}</p></div></div></div><dl className="mt-6 grid grid-cols-3 gap-2 text-center"><div className="rounded-xl bg-zinc-50 p-3"><dt className="text-xs text-zinc-500">Travel</dt><dd className="mt-1 text-sm font-semibold text-zinc-900">Train</dd></div><div className="rounded-xl bg-zinc-50 p-3"><dt className="text-xs text-zinc-500">Time</dt><dd className="mt-1 text-sm font-semibold text-zinc-900">{currentJourney.minutes} min</dd></div><div className="rounded-xl bg-zinc-50 p-3"><dt className="text-xs text-zinc-500">Distance</dt><dd className="mt-1 text-sm font-semibold text-zinc-900">7.4 km</dd></div></dl></section>
            <section aria-labelledby="steps-heading" className="rounded-2xl border border-zinc-200 bg-white p-5"><h2 id="steps-heading" className="font-semibold text-zinc-900">Route steps</h2><ol className="mt-4 space-y-4 text-sm"><li className="flex gap-3"><span className="font-semibold text-blue-600">1</span><div><p className="font-medium text-zinc-800">Walk to Newtown Station</p><p className="text-zinc-500">4 minutes</p></div></li><li className="flex gap-3"><span className="font-semibold text-blue-600">2</span><div><p className="font-medium text-zinc-800">Train to Central Station</p><p className="text-zinc-500">10 minutes</p></div></li><li className="flex gap-3"><span className="font-semibold text-blue-600">3</span><div><p className="font-medium text-zinc-800">Walk to UTS Library</p><p className="text-zinc-500">8 minutes</p></div></li></ol></section>
          </div>

          <section aria-label="Route map preview" className="relative min-h-[480px] overflow-hidden rounded-2xl border border-zinc-200 bg-[#f3f7f5]"><div className="absolute inset-0 opacity-60" style={{ backgroundImage: "linear-gradient(to right, rgba(92,124,110,.13) 1px, transparent 1px), linear-gradient(to bottom, rgba(92,124,110,.13) 1px, transparent 1px)", backgroundSize: "56px 56px" }} /><div className="absolute left-[22%] top-[22%] h-[58%] w-[55%] rotate-[28deg] rounded-[50%] border-[5px] border-blue-500 border-l-transparent border-r-transparent" /><span className="absolute left-[18%] top-[70%] flex h-4 w-4 items-center justify-center rounded-full border-4 border-blue-600 bg-white shadow" /><span className="absolute left-[52%] top-[48%] -translate-x-1/2 rounded-lg bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 shadow">Central</span><span className="absolute left-[78%] top-[20%] flex h-5 w-5 items-center justify-center rounded-sm bg-blue-600 shadow" /><span className="absolute bottom-5 left-5 rounded-lg bg-white px-3 py-2 text-sm font-medium text-zinc-800 shadow">Newtown → Central → UTS</span></section>
        </div>

        <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between"><Link href="/meetups/confirmed" className="rounded-lg border border-zinc-300 px-5 py-2.5 text-center text-sm font-medium text-zinc-700 hover:bg-white">← Back to meeting</Link><button type="button" onClick={() => setFeedback("Maps preview ready — external navigation is disabled in this frontend demo.")} className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700">Open in Maps ↗</button></div><p role="status" className="mt-3 text-right text-sm text-blue-700">{feedback}</p>
      </main>
    </div>
  );
}
