"use client";

import Link from "next/link";
import { useState } from "react";

import { MeetupHeader } from "../_components/meetup-header";
import { CheckIcon, ResponseProgress } from "../_components/prototype-ui";
import { useMeetupFlow } from "../_state/MeetupFlowProvider";
import { useMeetingSnapshot } from "../_state/useMeetingSnapshot";

const PURPOSE_LABELS = {
  study: "Group Study",
  work: "Assignment Work",
  presentation: "Presentation Practice",
  casual: "Casual Meetup",
  custom: "Custom",
} as const;

export default function InviteGroupPage() {
  const { state, session, sessionReady } = useMeetupFlow();
  const { data, error: meetingError } = useMeetingSnapshot();
  const [feedback, setFeedback] = useState("");
  const members = data?.participants ?? [];
  const submittedCount = data?.responses.responded ?? 0;
  const invitees = session?.invites ?? [];
  const shareUrl = invitees[0]?.inviteUrl ?? session?.organizerInvite.inviteUrl ?? "";
  const purposeLabel = state.draft.purpose === "custom"
    ? state.draft.customPurpose
    : PURPOSE_LABELS[state.draft.purpose];
  const emailHref = `mailto:?subject=${encodeURIComponent(`Join ${state.draft.name} on CONVENE`)}&body=${encodeURIComponent(`Add your availability and preferences for ${state.draft.name}: ${shareUrl}`)}`;

  async function handleCopy(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setFeedback("Invite link copied");
    } catch {
      setFeedback("Copy is unavailable here. Select the link and copy it manually.");
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50">
      <MeetupHeader backHref="/meetups/new" />
      <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-10 sm:px-8 sm:py-12">
        {!sessionReady || !session ? (
          <p role="status" className="rounded-xl bg-white p-6 text-zinc-700">
            {!sessionReady ? "Loading your meeting…" : "Create a meeting before inviting your group."}
          </p>
        ) : (
          <>
            <p className="text-sm font-semibold tracking-wide text-blue-600">{state.draft.name.toUpperCase()}{purposeLabel ? ` · ${purposeLabel.toUpperCase()}` : ""}</p>
            <h1 className="mt-1 text-3xl font-semibold text-zinc-900">Invite your group</h1>
            <p className="mt-2 text-zinc-500">Each invite has a private participant token. Share each person&apos;s own link.</p>

            <section aria-labelledby="invite-link-heading" className="mt-8 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6">
              <h2 id="invite-link-heading" className="text-xs font-medium tracking-wide text-zinc-500">PERSONAL INVITE LINKS</h2>
              <ul className="mt-2 divide-y divide-zinc-100">
                {invitees.length ? invitees.map((invite) => (
                  <li key={invite.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-zinc-900">{invite.name}</p>
                      <a className="block truncate font-mono text-xs text-blue-700 underline" href={invite.inviteUrl}>{invite.inviteUrl}</a>
                    </div>
                    <button type="button" onClick={() => void handleCopy(invite.inviteUrl)} className="min-h-10 rounded-lg border border-zinc-300 px-4 text-sm font-medium text-zinc-900 hover:bg-zinc-50">Copy {invite.name}&apos;s link</button>
                  </li>
                )) : (
                  <li className="py-3 text-sm text-zinc-600">
                    No invitees were added. Use your own participant link to submit a response:
                    <a className="mt-1 block break-all text-blue-700 underline" href={session.organizerInvite.inviteUrl}>{session.organizerInvite.inviteUrl}</a>
                  </li>
                )}
              </ul>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <a href={emailHref} onClick={() => setFeedback("Email invite ready in your email app.")} className="flex min-h-11 items-center justify-center rounded-lg border border-zinc-300 px-4 py-2.5 text-sm font-medium text-zinc-900 hover:bg-zinc-50">Share first invite via email</a>
                <button type="button" onClick={() => void handleCopy(shareUrl)} className="min-h-11 rounded-lg border border-zinc-300 px-4 py-2.5 text-sm font-medium text-zinc-900 hover:bg-zinc-50">Copy first invite link</button>
              </div>
              <p aria-live="polite" className="mt-3 min-h-5 text-sm text-blue-700">{feedback}</p>
            </section>

            <section aria-labelledby="responses-heading" className="mt-6 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6">
              {meetingError ? <p role="alert" className="mb-4 text-sm text-rose-700">{meetingError}</p> : null}
              <div className="flex items-center justify-between gap-4">
                <h2 id="responses-heading" className="text-base font-semibold text-zinc-900">Group responses</h2>
                <span className="text-sm text-zinc-500">{submittedCount} of {data?.responses.total ?? 0} responded</span>
              </div>
              <div className="mt-3"><ResponseProgress value={submittedCount} max={data?.responses.total ?? 0} /></div>
              {members.length ? (
                <ul className="mt-5 divide-y divide-zinc-100">
                  {members.map((member) => (
                    <li key={member.id} className="flex items-center justify-between gap-3 py-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-100 text-sm font-medium text-blue-700">{member.name.slice(0, 1).toUpperCase()}</span>
                        <span className="truncate text-sm text-zinc-900">{member.name}</span>
                      </div>
                      {member.responseStatus === "responded" ? (
                        <span className="flex flex-none items-center gap-1.5 text-sm font-medium text-emerald-600"><span className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-100"><CheckIcon /></span>Submitted</span>
                      ) : (
                        <span className="flex flex-none items-center gap-1.5 text-sm text-zinc-400"><span className="h-1.5 w-1.5 rounded-full bg-zinc-400" />Waiting</span>
                      )}
                    </li>
                  ))}
                </ul>
              ) : <p className="mt-4 text-sm text-zinc-500">Loading group responses…</p>}
            </section>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <Link href="/meetups/availability" className="rounded-lg px-3 py-2.5 text-center text-sm font-medium text-blue-600 hover:bg-blue-50">Submit your response →</Link>
              <Link href="/meetups/waiting" className="rounded-lg bg-zinc-900 px-5 py-2.5 text-center text-sm font-medium text-white transition-colors hover:bg-zinc-800">Open waiting room →</Link>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
