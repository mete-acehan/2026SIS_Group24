"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { MeetupHeader } from "../_components/meetup-header";
import { ScoreRing } from "../_components/prototype-ui";
import { useMeetupFlow } from "../_state/MeetupFlowProvider";
import { useMeetingSnapshot } from "../_state/useMeetingSnapshot";
import { meetingRequest } from "@/lib/meetings/client";
import {
  groupRecommendationsByVenue,
  presentRecommendation,
} from "@/lib/meetings/presentation";

export default function VotePage() {
  const router = useRouter();
  const { state, session, updateSession } = useMeetupFlow();
  const { data, loading, error, refresh } = useMeetingSnapshot();
  const [pending, setPending] = useState("");
  const [actionError, setActionError] = useState("");
  const recommendations = data?.meeting
    ? data.recommendations.map((candidate) => presentRecommendation(candidate, data.meeting, data.responses.responded))
    : [];
  const venueGroups = groupRecommendationsByVenue(recommendations);
  const currentVote = data?.participants.find((participant) => participant.id === data.currentParticipantId)?.votedCandidateId;
  const selectedCandidateId = currentVote || session?.selectedCandidateId || recommendations[0]?.id || "";
  const voteWinner = data
    ? [...data.recommendations].sort((first, second) => second.votes - first.votes || first.rank - second.rank)[0]
    : undefined;
  const finalCandidateId = voteWinner?.id ?? selectedCandidateId;
  const currentParticipant = data?.participants.find((participant) => participant.id === data.currentParticipantId);
  const isOrganizer = currentParticipant?.organizer === true;

  async function castVote(candidateId: string) {
    if (!session) return;
    setPending(candidateId);
    setActionError("");
    try {
      await meetingRequest(
        `/api/meetings/${encodeURIComponent(session.meetingId)}/votes`,
        session.organizerInvite.inviteToken,
        { method: "POST", body: JSON.stringify({ candidateId }) },
      );
      updateSession({ selectedCandidateId: candidateId });
      await refresh();
    } catch (voteError) {
      setActionError(voteError instanceof Error ? voteError.message : "Your vote could not be saved.");
    } finally {
      setPending("");
    }
  }

  async function finalizeMeeting() {
    if (!session || !finalCandidateId) return;
    setPending("finalize");
    setActionError("");
    try {
      await meetingRequest(
        `/api/meetings/${encodeURIComponent(session.meetingId)}/finalize`,
        session.organizerToken,
        { method: "POST", body: JSON.stringify({ candidateId: finalCandidateId }) },
      );
      router.push("/meetups/confirmed");
    } catch (finalizeError) {
      setActionError(finalizeError instanceof Error ? finalizeError.message : "The meeting could not be finalised.");
    } finally {
      setPending("");
    }
  }

  return (
    <div className="min-h-screen bg-zinc-50">
      <MeetupHeader backHref="/meetups/recommendations" />
      <main className="mx-auto w-full max-w-5xl px-5 py-8 sm:px-8 sm:py-10">
        <p className="text-sm font-semibold tracking-wide text-blue-600">{(data?.meeting.title ?? state.draft.name).toUpperCase()}</p>
        <h1 className="mt-1 text-3xl font-semibold text-zinc-900">Group voting</h1>
        <p className="mt-2 text-zinc-500">Votes are saved for your personal invite and can be changed before finalisation.</p>
        {loading ? <p role="status" className="mt-5 text-zinc-600">Loading options…</p> : null}
        {error || actionError ? <p role="alert" className="mt-5 rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700">{actionError || error}</p> : null}

        {recommendations.length ? (
          <fieldset className="mt-7 grid gap-4 lg:grid-cols-3">
            <legend className="sr-only">Meeting options</legend>
            {venueGroups.map((times) => {
              const activeRecommendation =
                times.find((time) => time.id === selectedCandidateId) ?? times[0];
              return (
                <section key={times[0].venueId} className={`rounded-2xl border bg-white p-5 transition ${times.some((time) => time.id === selectedCandidateId) ? "border-blue-500 ring-2 ring-blue-100" : "border-zinc-200"}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div><p className="text-xs font-semibold tracking-wide text-blue-600">{times.length} suitable {times.length === 1 ? "time" : "times"}</p><h2 className="mt-1 font-semibold text-zinc-900">{activeRecommendation.name}</h2></div>
                    <ScoreRing score={activeRecommendation.score} />
                  </div>
                  <p className="mt-3 text-sm text-zinc-600">{activeRecommendation.averageTravelMinutes} min average · {activeRecommendation.availabilityLabel}</p>
                  <ul className="mt-4 space-y-2">
                    {times.map((time) => {
                      const candidate = data?.recommendations.find((item) => item.id === time.id);
                      const voters = candidate?.votedBy ?? [];
                      const selected = selectedCandidateId === time.id;
                      return (
                        <li key={time.id}>
                          <button
                            type="button"
                            aria-pressed={selected}
                            disabled={pending !== ""}
                            onClick={() => void castVote(time.id)}
                            className={`flex min-h-11 w-full items-center justify-between gap-3 rounded-lg border px-3 py-2 text-left text-sm ${selected ? "border-blue-300 bg-blue-50" : "border-zinc-200 hover:bg-zinc-50"} disabled:cursor-wait`}
                          >
                            <span>
                              <span className="block font-medium text-zinc-900">{time.dayLabel}, {time.dateLabel} · {time.startTime}–{time.endTime}</span>
                              <span className="block text-xs text-zinc-500">{voters.length} group vote{voters.length === 1 ? "" : "s"} · {time.availabilityLabel}</span>
                            </span>
                            <strong className="shrink-0 text-xs text-blue-700">
                              {pending === time.id ? "Saving…" : currentVote === time.id ? "Vote recorded" : "Vote"}
                            </strong>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}
          </fieldset>
        ) : !loading ? <p className="mt-5 rounded-xl bg-white p-5 text-zinc-600">There are no recommendations to vote on yet.</p> : null}

        {isOrganizer && recommendations.length ? (
          <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
            <Link href="/meetups/recommendations" className="rounded-lg border border-zinc-300 px-5 py-2.5 text-center text-sm font-medium text-zinc-700 hover:bg-white">← Back to results</Link>
            <button type="button" disabled={!finalCandidateId || pending !== "" || data?.meeting.status === "finalized"} onClick={() => void finalizeMeeting()} className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-wait disabled:opacity-60">{pending === "finalize" ? "Finalising…" : data?.meeting.status === "finalized" ? "Meeting finalised" : `Finalise vote winner: ${recommendations.find((option) => option.id === finalCandidateId)?.name ?? "top-ranked option"} →`}</button>
          </div>
        ) : null}
        {data?.meeting.status === "finalized" ? <Link href="/meetups/confirmed" className="mt-6 block text-center text-blue-700 underline">View confirmed meeting</Link> : null}
      </main>
    </div>
  );
}
