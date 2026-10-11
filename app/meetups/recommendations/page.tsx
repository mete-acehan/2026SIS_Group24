"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { RecommendationCard } from "@/components/meetings/RecommendationCard";
import { MeetupHeader } from "../_components/meetup-header";
import type { MapMode } from "../_components/recommendations-map";
import { useMeetupFlow } from "../_state/MeetupFlowProvider";
import { useMeetingSnapshot } from "../_state/useMeetingSnapshot";
import { presentParticipant, presentRecommendation } from "@/lib/meetings/presentation";

// MapLibre needs `window`, so only render the map in the browser.
const RecommendationsMap = dynamic(() => import("../_components/recommendations-map"), { ssr: false });

export default function RecommendationsPage() {
  const router = useRouter();
  const { state, session, updateSession } = useMeetupFlow();
  const { data, loading, error } = useMeetingSnapshot();
  const [mapMode, setMapMode] = useState<MapMode>("venue");
  const participants = data?.participants.map(presentParticipant) ?? [];
  const recommendations = data?.meeting
    ? data.recommendations.map((candidate) =>
        presentRecommendation(candidate, data.meeting, data.responses.responded),
      )
    : [];
  const selected = recommendations.find((venue) => venue.id === session?.selectedCandidateId) ?? recommendations[0];
  const submittedCount = data?.responses.responded ?? 0;

  function selectOnMap(recommendationId: string) {
    updateSession({ selectedCandidateId: recommendationId });
    setMapMode("venue");
  }

  function selectAndGo(recommendationId: string, destination: "breakdown" | "vote") {
    updateSession({ selectedCandidateId: recommendationId });
    router.push(destination === "breakdown" ? "/meetups/travel-breakdown" : "/meetups/vote");
  }

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50">
      <MeetupHeader backHref="/meetups/waiting" />
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-8 sm:px-8 sm:py-10">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row"><div><p className="text-sm font-semibold tracking-wide text-blue-600">{(data?.meeting.title ?? state.draft.name).toUpperCase()}</p><h1 className="mt-1 text-3xl font-semibold text-zinc-900">Meeting recommendations</h1><p className="mt-2 text-zinc-500">Based on {submittedCount} submitted responses. Each option shows how many participants can attend.</p></div>{recommendations.length ? <Link href="/meetups/vote" className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700">Go to group vote →</Link> : null}</div>
        {error ? <p role="alert" className="mt-5 rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p> : null}
        {loading ? <p role="status" className="mt-5 text-sm text-zinc-600">Loading recommendations…</p> : null}
        {!loading && recommendations.length === 0 ? <p className="mt-5 rounded-xl bg-white p-5 text-zinc-600">No recommendations are available yet. Submit at least two member responses and generate recommendations from the waiting room.</p> : null}

        {selected ? <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="flex flex-col gap-4">{recommendations.map((venue) => <RecommendationCard key={venue.id} venue={venue} selected={venue.id === selected.id} onSelect={() => selectOnMap(venue.id)} actions={<><button type="button" onClick={() => selectAndGo(venue.id, "breakdown")} className="min-h-11 rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-900 hover:bg-zinc-50">View breakdown</button><button type="button" onClick={() => selectAndGo(venue.id, "vote")} className="min-h-11 rounded-lg bg-blue-50 px-4 py-2 text-sm font-medium text-blue-700 hover:bg-blue-100">Vote for this →</button></>} />)}</div>
          <section aria-label="Recommendation map preview" className="relative min-h-[520px] overflow-hidden rounded-2xl border border-zinc-200 bg-[#f4f7f8] lg:sticky lg:top-5 lg:h-[calc(100vh-3rem)] lg:max-h-[720px]">
            <RecommendationsMap mode={mapMode} participants={participants} recommendations={recommendations} selectedId={selected.id} onSelect={selectOnMap} />
            <div className="absolute right-4 top-4 z-10 flex overflow-hidden rounded-full border border-zinc-200 bg-white text-xs font-medium shadow-sm"><button type="button" aria-pressed={mapMode === "venue"} onClick={() => setMapMode("venue")} className={`px-3 py-2 ${mapMode === "venue" ? "bg-zinc-100 text-zinc-900" : "text-zinc-500"}`}>Venue</button><button type="button" aria-pressed={mapMode === "members"} onClick={() => setMapMode("members")} className={`px-3 py-2 ${mapMode === "members" ? "bg-zinc-100 text-zinc-900" : "text-zinc-500"}`}>Members</button></div>
            <div className="absolute bottom-4 left-4 right-4 z-10 rounded-xl bg-white p-3 shadow-sm"><p className="font-medium text-zinc-900">{mapMode === "venue" ? selected.name : "Member starting points"}</p><p className="text-xs text-zinc-500">{mapMode === "venue" ? `${selected.dayLabel} · ${selected.startTime}` : "Approximate participant locations"}</p></div>
          </section>
        </div> : null}
      </main>
    </div>
  );
}
