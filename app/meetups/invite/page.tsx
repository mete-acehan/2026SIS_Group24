"use client";

import Link from "next/link";
import { useState } from "react";
import { MeetupHeader } from "../_components/meetup-header";

const INVITE_LINK = "convene.app/join/cs-assignment-xK9p2";

const MEMBERS = [
  { initials: "AC", name: "Alex Chen", color: "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300", status: "submitted" },
  { initials: "MP", name: "Maya Patel", color: "bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300", status: "submitted" },
  { initials: "JS", name: "Jordan Smith", color: "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300", status: "waiting" },
  { initials: "SL", name: "Sam Lee", color: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300", status: "waiting" },
  { initials: "PK", name: "Priya Kumar", color: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300", status: "submitted" },
  { initials: "TW", name: "Tom Wilson", color: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300", status: "waiting" },
] as const;

function CheckIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4">
      <path
        fillRule="evenodd"
        d="M16.704 5.29a1 1 0 010 1.415l-7.09 7.09a1 1 0 01-1.415 0L4.296 9.89a1 1 0 111.415-1.414l3.09 3.09 6.383-6.384a1 1 0 011.415 0z"
        clipRule="evenodd"
      />
    </svg>
  );
}

export default function InviteGroupPage() {
  const [copied, setCopied] = useState(false);
  const submittedCount = MEMBERS.filter((m) => m.status === "submitted").length;
  const progress = (submittedCount / MEMBERS.length) * 100;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(`https://${INVITE_LINK}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard unavailable — ignore
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50 dark:bg-black">
      <MeetupHeader />

      <main className="mx-auto w-full max-w-2xl flex-1 px-8 py-12">
        <p className="text-sm font-semibold tracking-wide text-blue-600 dark:text-blue-400">
          CS ASSIGNMENT SPRINT
        </p>
        <h1 className="mt-1 text-3xl font-semibold text-zinc-900 dark:text-zinc-50">
          Invite your group
        </h1>
        <p className="mt-2 text-zinc-500 dark:text-zinc-400">
          Share this link so members can add their availability and preferences.
        </p>

        <div className="mt-8 rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-950">
          <p className="text-xs font-medium tracking-wide text-zinc-500 dark:text-zinc-400">
            INVITE LINK
          </p>
          <div className="mt-2 flex gap-3">
            <div className="flex-1 truncate rounded-lg border border-zinc-300 bg-zinc-50 px-4 py-2.5 font-mono text-sm text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
              {INVITE_LINK}
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="rounded-lg border border-zinc-300 px-4 py-2.5 text-sm font-medium text-zinc-900 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-100 dark:hover:bg-zinc-900"
            >
              {copied ? "Copied!" : "Copy"}
            </button>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <button
              type="button"
              className="rounded-lg border border-zinc-300 px-4 py-2.5 text-sm font-medium text-zinc-900 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-100 dark:hover:bg-zinc-900"
            >
              Share via email
            </button>
            <button
              type="button"
              className="rounded-lg border border-zinc-300 px-4 py-2.5 text-sm font-medium text-zinc-900 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-100 dark:hover:bg-zinc-900"
            >
              Share via Slack
            </button>
          </div>
        </div>

        <div className="mt-6 rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-950">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
              Group responses
            </h2>
            <span className="text-sm text-zinc-500 dark:text-zinc-400">
              {submittedCount} of {MEMBERS.length} responded
            </span>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
            <div
              className="h-full rounded-full bg-blue-600"
              style={{ width: `${progress}%` }}
            />
          </div>

          <ul className="mt-5 divide-y divide-zinc-100 dark:divide-zinc-900">
            {MEMBERS.map((member) => (
              <li
                key={member.initials}
                className="flex items-center justify-between py-3"
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-full text-xs font-medium ${member.color}`}
                  >
                    {member.initials}
                  </span>
                  <span className="text-sm text-zinc-900 dark:text-zinc-100">
                    {member.name}
                  </span>
                </div>
                {member.status === "submitted" ? (
                  <span className="flex items-center gap-1.5 text-sm font-medium text-emerald-600 dark:text-emerald-400">
                    <span className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-950">
                      <CheckIcon />
                    </span>
                    Submitted
                  </span>
                ) : (
                  <span className="flex items-center gap-1.5 text-sm text-zinc-400 dark:text-zinc-500">
                    <span className="h-1.5 w-1.5 rounded-full bg-zinc-400 dark:bg-zinc-600" />
                    Waiting
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-8 flex items-center justify-between">
          <button
            type="button"
            className="text-sm font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
          >
            Preview member experience →
          </button>
          <Link
            href="/meetups/waiting"
            className="rounded-lg bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-zinc-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            Open waiting room →
          </Link>
        </div>
      </main>
    </div>
  );
}
