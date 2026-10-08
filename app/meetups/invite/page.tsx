"use client";

import Link from "next/link";
import { useState } from "react";

import { MeetupHeader } from "../_components/meetup-header";
import { Avatar, CheckIcon, ResponseProgress } from "../_components/prototype-ui";
import { useMeetupFlow } from "../_state/MeetupFlowProvider";

const INVITE_LINK = "convene.app/join/cs-assignment-xK9p2";

const PURPOSE_LABELS = {
  "group-study": "Group Study",
  "assignment-work": "Assignment Work",
  "presentation-practice": "Presentation Practice",
  "casual-meetup": "Casual Meetup",
  custom: "Custom",
} as const;

export default function InviteGroupPage() {
  const { state } = useMeetupFlow();
  const [feedback, setFeedback] = useState("");
  const submittedCount = state.participants.filter((member) => member.status === "submitted").length;
  const fullInviteLink = `https://${INVITE_LINK}`;
  const purposeLabel = state.draft.purpose === "custom"
    ? state.draft.customPurpose
    : PURPOSE_LABELS[state.draft.purpose];
  const emailHref = `mailto:?subject=${encodeURIComponent(`Join ${state.draft.name} on CONVENE`)}&body=${encodeURIComponent(`Add your availability and preferences for ${state.draft.name}: ${fullInviteLink}`)}`;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(fullInviteLink);
      setFeedback("Invite link copied");
    } catch {
      setFeedback("Copy is unavailable here. Select the link and copy it manually.");
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50">
      <MeetupHeader backHref="/meetups/new" />

      <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-10 sm:px-8 sm:py-12">
        <p className="text-sm font-semibold tracking-wide text-blue-600">{state.draft.name.toUpperCase()}{purposeLabel ? ` · ${purposeLabel.toUpperCase()}` : ""}</p>
        <h1 className="mt-1 text-3xl font-semibold text-zinc-900">Invite your group</h1>
        <p className="mt-2 text-zinc-500">Share this link so members can add their availability and preferences.</p>

        <section aria-labelledby="invite-link-heading" className="mt-8 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6">
          <h2 id="invite-link-heading" className="text-xs font-medium tracking-wide text-zinc-500">INVITE LINK</h2>
          <div className="mt-2 flex flex-col gap-3 sm:flex-row">
            <div className="min-w-0 flex-1 truncate rounded-lg border border-zinc-300 bg-zinc-50 px-4 py-2.5 font-mono text-sm text-zinc-700">{INVITE_LINK}</div>
            <button type="button" onClick={handleCopy} className="min-h-11 rounded-lg border border-zinc-300 px-5 py-2.5 text-sm font-medium text-zinc-900 hover:bg-zinc-50">{feedback === "Invite link copied" ? "✓ Copied" : "Copy link"}</button>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <a href={emailHref} onClick={() => setFeedback("Email invite ready in your email app.")} className="flex min-h-11 items-center justify-center rounded-lg border border-zinc-300 px-4 py-2.5 text-sm font-medium text-zinc-900 hover:bg-zinc-50">Share via email</a>
            <button type="button" onClick={() => setFeedback("Slack sharing is a frontend demo — no message was sent.")} className="min-h-11 rounded-lg border border-zinc-300 px-4 py-2.5 text-sm font-medium text-zinc-900 hover:bg-zinc-50">Share via Slack</button>
          </div>
          <p aria-live="polite" className="mt-3 min-h-5 text-sm text-blue-700">{feedback}</p>
        </section>

        <section aria-labelledby="responses-heading" className="mt-6 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6">
          <div className="flex items-center justify-between gap-4">
            <h2 id="responses-heading" className="text-base font-semibold text-zinc-900">Group responses</h2>
            <span className="text-sm text-zinc-500">{submittedCount} of {state.participants.length} responded</span>
          </div>
          <div className="mt-3"><ResponseProgress value={submittedCount} max={state.participants.length} /></div>
          <ul className="mt-5 divide-y divide-zinc-100">
            {state.participants.map((member) => (
              <li key={member.id} className="flex items-center justify-between gap-3 py-3">
                <div className="flex min-w-0 items-center gap-3"><Avatar participant={member} /><span className="truncate text-sm text-zinc-900">{member.name}</span></div>
                {member.status === "submitted" ? (
                  <span className="flex flex-none items-center gap-1.5 text-sm font-medium text-emerald-600"><span className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-100"><CheckIcon /></span>Submitted</span>
                ) : (
                  <span className="flex flex-none items-center gap-1.5 text-sm text-zinc-400"><span className="h-1.5 w-1.5 rounded-full bg-zinc-400" />Waiting</span>
                )}
              </li>
            ))}
          </ul>
        </section>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Link href="/meetups/availability" className="rounded-lg px-3 py-2.5 text-center text-sm font-medium text-blue-600 hover:bg-blue-50">Preview member experience →</Link>
          <Link href="/meetups/waiting" className="rounded-lg bg-zinc-900 px-5 py-2.5 text-center text-sm font-medium text-white transition-colors hover:bg-zinc-800">Open waiting room →</Link>
        </div>
      </main>
    </div>
  );
}
