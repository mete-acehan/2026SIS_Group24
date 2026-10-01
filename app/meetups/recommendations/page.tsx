"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import type { Recommendation } from "@/types/prototype";

import { MeetupHeader } from "../_components/meetup-header";
import { Avatar, ScoreRing } from "../_components/prototype-ui";
import { useMeetupFlow } from "../_state/MeetupFlowProvider";

function VenueCard({ venue, selected, onBreakdown, onVote }: { venue: Recommendation; selected: boolean; onBreakdown: () => void; onVote: () => void }) {
  return (
    <article className={`rounded-2xl border bg-white p-5 ${selected ? "border-blue-500 shadow-sm" : "border-zinc-200"}`}>
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3"><span className="mt-0.5 flex h-6 w-6 flex-none items-center justify-center rounded-full bg-zinc-100 text-xs font-medium text-zinc-600">{venue.rank}</span><div><h2 className="font-semibold text-zinc-900">{venue.name}</h2><p className="mt-0.5 text-sm text-zinc-500">{venue.address}</p><p className="text-sm text-zinc-500">{venue.dayLabel} · {venue.startTime}</p></div></div>
        <div className="text-center"><ScoreRing score={venue.score} /><span className="mt-1 block text-[11px] font-medium tracking-wide text-zinc-400">MeetScore</span></div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3"><div className="rounded-lg bg-zinc-50 px-3 py-2"><p className="text-[11px] font-medium tracking-wide text-zinc-400">AVG TRAVEL</p><p className="text-sm font-semibold text-zinc-900">{venue.averageTravelMinutes} min</p></div><div className="rounded-lg bg-zinc-50 px-3 py-2"><p className="text-[11px] font-medium tracking-wide text-zinc-400">LONGEST</p><p className="text-sm font-semibold text-zinc-900">{venue.longestTravelMinutes} min</p></div></div>
      <p className={`mt-3 flex items-center gap-1.5 text-sm font-medium ${venue.allAvailable ? "text-emerald-600" : "text-amber-600"}`}><span className={`h-1.5 w-1.5 rounded-full ${venue.allAvailable ? "bg-emerald-500" : "bg-amber-400"}`} />{venue.availabilityLabel}</p>
      <div className="mt-3 flex flex-wrap gap-2">{venue.tags.map((tag) => <span key={tag} className="rounded-full border border-zinc-200 px-2.5 py-1 text-xs text-zinc-600">{tag}</span>)}</div>
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2"><button type="button" onClick={onBreakdown} className="min-h-11 rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-900 hover:bg-zinc-50">View breakdown</button><button type="button" onClick={onVote} className="min-h-11 rounded-lg bg-blue-50 px-4 py-2 text-sm font-medium text-blue-700 hover:bg-blue-100">Vote for this →</button></div>
    </article>
  );
}

export default function RecommendationsPage() {
  const router = useRouter();
  const { state, dispatch } = useMeetupFlow();
  const [mapMode, setMapMode] = useState<"venue" | "members">("venue");
  const selected = state.recommendations.find((venue) => venue.id === state.selectedRecommendationId) ?? state.recommendations[0];
  const submittedCount = state.participants.filter((member) => member.status === "submitted").length;

  function selectAndGo(recommendationId: string, destination: "breakdown" | "vote") {
    dispatch({ type: "select-recommendation", recommendationId });
    if (destination === "vote") dispatch({ type: "cast-vote", participantId: state.currentParticipantId, recommendationId });
    router.push(destination === "breakdown" ? "/meetups/travel-breakdown" : "/meetups/vote");
  }

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50">
      <MeetupHeader backHref="/meetups/waiting" />
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-8 sm:px-8 sm:py-10">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row"><div><p className="text-sm font-semibold tracking-wide text-blue-600">{state.draft.name.toUpperCase()}</p><h1 className="mt-1 text-3xl font-semibold text-zinc-900">Meeting recommendations</h1><p className="mt-2 text-zinc-500">Based on {submittedCount} of {state.participants.length} responses. Results improve as more members submit.</p></div><Link href="/meetups/vote" className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700">Go to group vote →</Link></div>

        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="flex flex-col gap-4">{state.recommendations.map((venue) => <VenueCard key={venue.id} venue={venue} selected={venue.id === selected.id} onBreakdown={() => selectAndGo(venue.id, "breakdown")} onVote={() => selectAndGo(venue.id, "vote")} />)}</div>
          <section aria-label="Recommendation map preview" className="relative min-h-[520px] overflow-hidden rounded-2xl border border-zinc-200 bg-[#f4f7f8] lg:sticky lg:top-5 lg:h-[calc(100vh-3rem)] lg:max-h-[720px]">
            <div className="absolute inset-0 opacity-50" style={{ backgroundImage: "linear-gradient(to right, rgba(90,120,135,.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(90,120,135,.12) 1px, transparent 1px)", backgroundSize: "64px 64px" }} />
            <div className="absolute left-[12%] top-[22%] h-1 w-3/4 rotate-12 rounded-full bg-white shadow-[0_0_0_1px_#dfe6ea]" /><div className="absolute left-[28%] top-[8%] h-3/4 w-1 -rotate-12 rounded-full bg-white shadow-[0_0_0_1px_#dfe6ea]" />
            <div className="absolute right-4 top-4 z-10 flex overflow-hidden rounded-full border border-zinc-200 bg-white text-xs font-medium shadow-sm"><button type="button" aria-pressed={mapMode === "venue"} onClick={() => setMapMode("venue")} className={`px-3 py-2 ${mapMode === "venue" ? "bg-zinc-100 text-zinc-900" : "text-zinc-500"}`}>Venue</button><button type="button" aria-pressed={mapMode === "members"} onClick={() => setMapMode("members")} className={`px-3 py-2 ${mapMode === "members" ? "bg-zinc-100 text-zinc-900" : "text-zinc-500"}`}>Members</button></div>
            {mapMode === "venue" ? state.recommendations.map((venue) => <button key={venue.id} type="button" onClick={() => dispatch({ type: "select-recommendation", recommendationId: venue.id })} style={{ top: venue.mapPosition.top, left: venue.mapPosition.left }} className={`absolute z-10 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 bg-white shadow ${selected.id === venue.id ? "border-blue-600" : "border-zinc-400"}`} aria-label={`Select ${venue.name}`}><span className={`h-2.5 w-2.5 rounded-full ${selected.id === venue.id ? "bg-blue-600" : "bg-zinc-400"}`} /></button>) : state.participants.map((member, index) => <span key={member.id} style={{ top: `${18 + (index % 3) * 30}%`, left: `${16 + Math.floor(index / 3) * 62}%` }} className="absolute z-10 -translate-x-1/2 -translate-y-1/2"><Avatar participant={member} size="sm" /></span>)}
            <div className="absolute bottom-4 left-4 right-4 z-10 rounded-xl bg-white p-3 shadow-sm"><p className="font-medium text-zinc-900">{mapMode === "venue" ? selected.name : "Member starting points"}</p><p className="text-xs text-zinc-500">{mapMode === "venue" ? `${selected.dayLabel} · ${selected.startTime}` : "Fixture locations used for the demo comparison"}</p></div>
          </section>
        </div>
      </main>
    </div>
  );
}
