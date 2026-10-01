"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { MeetupHeader } from "../_components/meetup-header";
import { Avatar, CheckIcon, ScoreRing } from "../_components/prototype-ui";
import { useMeetupFlow } from "../_state/MeetupFlowProvider";

export default function VotePage() {
  const router = useRouter();
  const { state, dispatch } = useMeetupFlow();
  const currentVote = state.votes[state.currentParticipantId] ?? state.selectedRecommendationId;

  function voteCount(recommendationId: string) {
    return Object.values(state.votes).filter((vote) => vote === recommendationId).length;
  }

  function finalise() {
    const winner = [...state.recommendations].sort((a, b) => voteCount(b.id) - voteCount(a.id) || b.score - a.score)[0];
    dispatch({ type: "confirm-recommendation", recommendationId: winner.id });
    router.push("/meetups/confirmed");
  }

  return (
    <div className="min-h-screen bg-zinc-50">
      <MeetupHeader backHref="/meetups/recommendations" />
      <main className="mx-auto w-full max-w-5xl px-5 py-8 sm:px-8 sm:py-10">
        <p className="text-sm font-semibold tracking-wide text-blue-600">{state.draft.name.toUpperCase()}</p><h1 className="mt-1 text-3xl font-semibold text-zinc-900">Group voting</h1><p className="mt-2 text-zinc-500">Choose the option that works best. You can change your vote before the result is finalised.</p>

        <fieldset className="mt-7 grid gap-4 lg:grid-cols-3"><legend className="sr-only">Meeting options</legend>{state.recommendations.map((recommendation) => {
          const selected = currentVote === recommendation.id;
          const voters = Object.entries(state.votes).filter(([, vote]) => vote === recommendation.id).map(([participantId]) => state.participants.find((participant) => participant.id === participantId)).filter((participant) => participant !== undefined);
          return <button key={recommendation.id} type="button" aria-pressed={selected} onClick={() => dispatch({ type: "cast-vote", participantId: state.currentParticipantId, recommendationId: recommendation.id })} className={`rounded-2xl border bg-white p-5 text-left transition ${selected ? "border-blue-500 ring-2 ring-blue-100" : "border-zinc-200 hover:border-zinc-300"}`}><div className="flex items-start justify-between gap-3"><div><div className="flex items-center gap-2"><p className="text-xs font-semibold tracking-wide text-blue-600">OPTION {recommendation.rank}</p>{selected ? <span aria-hidden="true" className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white"><CheckIcon /></span> : null}</div><h2 className="mt-1 font-semibold text-zinc-900">{recommendation.name}</h2><p className="mt-1 text-sm text-zinc-500">{recommendation.dayLabel} · {recommendation.startTime}</p></div><ScoreRing score={recommendation.score} /></div><p className="mt-4 text-sm text-zinc-600">{recommendation.averageTravelMinutes} min average · {recommendation.availabilityLabel}</p><div className="mt-5 flex items-center justify-between"><div className="flex -space-x-2">{voters.map((participant) => <span key={participant.id} className="rounded-full border-2 border-white"><Avatar participant={participant} size="sm" /></span>)}</div><strong className="text-sm text-zinc-900">{voteCount(recommendation.id)} vote{voteCount(recommendation.id) === 1 ? "" : "s"}</strong></div></button>;
        })}</fieldset>

        <section aria-labelledby="votes-heading" className="mt-6 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6"><h2 id="votes-heading" className="font-semibold text-zinc-900">Current votes</h2><div className="mt-4 grid gap-3 sm:grid-cols-2">{Object.entries(state.votes).map(([participantId, recommendationId]) => {
          const participant = state.participants.find((item) => item.id === participantId);
          const recommendation = state.recommendations.find((item) => item.id === recommendationId);
          if (!participant || !recommendation) return null;
          return <div key={participantId} className="flex items-center justify-between gap-3 rounded-xl bg-zinc-50 p-3"><div className="flex items-center gap-3"><Avatar participant={participant} size="sm" /><span className="text-sm text-zinc-800">{participant.name}</span></div><span className="text-sm font-medium text-blue-700">{recommendation.name}</span></div>;
        })}</div></section>

        <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between"><Link href="/meetups/recommendations" className="rounded-lg border border-zinc-300 px-5 py-2.5 text-center text-sm font-medium text-zinc-700 hover:bg-white">← Back to results</Link><button type="button" onClick={finalise} className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700">Finalise winning option →</button></div>
      </main>
    </div>
  );
}
