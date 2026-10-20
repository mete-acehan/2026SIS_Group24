"use client";

import Link from "next/link";
import { useState } from "react";

import { MeetupHeader } from "../_components/meetup-header";
import { CheckIcon, ResponseProgress } from "../_components/prototype-ui";
import { useMeetupFlow } from "../_state/MeetupFlowProvider";
import { useMeetingSnapshot } from "../_state/useMeetingSnapshot";
import { meetingRequest } from "@/lib/meetings/client";

function ClockIcon() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} className="h-7 w-7" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path strokeLinecap="round" strokeLinejoin="round" d="M12 7v5l3 3" /></svg>;
}

export default function WaitingRoomPage() {
  const { state, session } = useMeetupFlow();
  const { data, loading, error, refresh } = useMeetingSnapshot();
  const [pending, setPending] = useState(false);
  const [actionError, setActionError] = useState("");
  const participants = data?.participants ?? [];
  const responded = data?.responses.responded ?? 0;
  const total = data?.responses.total ?? 0;
  const remaining = total - responded;

  async function generateRecommendations() {
    if (!session) return;
    setPending(true);
    setActionError("");
    try {
      await meetingRequest(
        `/api/meetings/${encodeURIComponent(session.meetingId)}/recommendations`,
        session.organizerToken,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ includeUnknownOpeningHours: false }),
        },
      );
      await refresh();
    } catch (requestError) {
      setActionError(requestError instanceof Error ? requestError.message : "Recommendations could not be generated.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50">
      <MeetupHeader backHref="/meetups/preferences" />
      <main className="mx-auto w-full max-w-xl flex-1 px-5 py-12 text-center sm:px-8 sm:py-16">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600"><ClockIcon /></div>
        <p className="mt-5 text-sm font-semibold tracking-wide text-blue-600">{(data?.meeting.title ?? state.draft.name).toUpperCase()}</p>
        <h1 className="mt-1 text-3xl font-semibold text-zinc-900">{loading ? "Loading responses…" : `${responded} of ${total} members responded`}</h1>
        <p className="mt-2 text-zinc-500">{remaining > 0 ? `Waiting for ${remaining} more member${remaining === 1 ? "" : "s"} to submit their availability.` : "Everyone has responded."}</p>
        {error ? <p role="alert" className="mt-4 text-sm text-rose-700">{error}</p> : null}

        <section aria-label="Group response status" className="mt-8 rounded-2xl border border-zinc-200 bg-white p-5 text-left sm:p-6">
          <ResponseProgress value={responded} max={total} />
          <ul className="mt-5 divide-y divide-zinc-100">
            {participants.map((participant) => (
              <li key={participant.id} className="flex items-center justify-between gap-3 py-3">
                <div className="flex min-w-0 items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-100 text-sm font-medium text-blue-700">{participant.name.slice(0, 1).toUpperCase()}</span><span className="truncate text-sm text-zinc-900">{participant.name}</span></div>
                {participant.responseStatus === "responded" ? (
                  <span className="flex flex-none items-center gap-1.5 text-sm font-medium text-emerald-600"><span className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-100"><CheckIcon /></span>Submitted</span>
                ) : (
                  <span className="flex flex-none items-center gap-1.5 text-sm font-medium text-amber-600"><span className="h-2.5 w-2.5 rounded-full bg-amber-400" />Waiting</span>
                )}
              </li>
            ))}
          </ul>
        </section>

        {actionError ? <p className="mt-4 text-sm text-rose-700" role="alert">{actionError}</p> : null}
        {data?.recommendations.length ? (
          <Link href="/meetups/recommendations" className="mt-6 flex w-full items-center justify-center rounded-lg bg-blue-600 px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-blue-700">View recommendations →</Link>
        ) : (
          <button type="button" disabled={!session || pending || loading} onClick={() => void generateRecommendations()} className="mt-6 w-full rounded-lg bg-blue-600 px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-wait disabled:opacity-60">{pending ? "Calculating fair meeting options…" : "Generate recommendations"}</button>
        )}
        <p className="mt-3 text-sm text-zinc-500">Recommendations require at least two members with submitted locations and availability. Responses refresh automatically.</p>
      </main>
    </div>
  );
}
