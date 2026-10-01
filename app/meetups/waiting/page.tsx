"use client";

import Link from "next/link";

import { MeetupHeader } from "../_components/meetup-header";
import { Avatar, CheckIcon, ResponseProgress } from "../_components/prototype-ui";
import { useMeetupFlow } from "../_state/MeetupFlowProvider";

function ClockIcon() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} className="h-7 w-7" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path strokeLinecap="round" strokeLinejoin="round" d="M12 7v5l3 3" /></svg>;
}

export default function WaitingRoomPage() {
  const { state } = useMeetupFlow();
  const submittedCount = state.participants.filter((member) => member.status === "submitted").length;
  const remaining = state.participants.length - submittedCount;

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50">
      <MeetupHeader backHref="/meetups/preferences" />
      <main className="mx-auto w-full max-w-xl flex-1 px-5 py-12 text-center sm:px-8 sm:py-16">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600"><ClockIcon /></div>
        <p className="mt-5 text-sm font-semibold tracking-wide text-blue-600">{state.draft.name.toUpperCase()}</p>
        <h1 className="mt-1 text-3xl font-semibold text-zinc-900">{submittedCount} of {state.participants.length} members responded</h1>
        <p className="mt-2 text-zinc-500">Waiting for {remaining} more member{remaining === 1 ? "" : "s"} to submit their preferences.</p>

        <section aria-label="Group response status" className="mt-8 rounded-2xl border border-zinc-200 bg-white p-5 text-left sm:p-6">
          <ResponseProgress value={submittedCount} max={state.participants.length} />
          <ul className="mt-5 divide-y divide-zinc-100">
            {state.participants.map((member) => (
              <li key={member.id} className="flex items-center justify-between gap-3 py-3">
                <div className="flex min-w-0 items-center gap-3"><Avatar participant={member} /><span className="truncate text-sm text-zinc-900">{member.name}</span></div>
                {member.status === "submitted" ? (
                  <span className="flex flex-none items-center gap-1.5 text-sm font-medium text-emerald-600"><span className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-100"><CheckIcon /></span>Submitted</span>
                ) : (
                  <span className="flex flex-none items-center gap-1.5 text-sm font-medium text-amber-600"><span className="h-2.5 w-2.5 rounded-full bg-amber-400" />Waiting</span>
                )}
              </li>
            ))}
          </ul>
        </section>

        <Link href="/meetups/recommendations" className="mt-6 flex w-full items-center justify-center rounded-lg bg-blue-600 px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-blue-700">View results →</Link>
        <p className="mt-3 text-sm text-zinc-500">Early results are available for the demo. Final recommendations improve as more members respond.</p>
      </main>
    </div>
  );
}
