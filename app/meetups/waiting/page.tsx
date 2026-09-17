"use client";

import Link from "next/link";
import { MeetupHeader } from "../_components/meetup-header";

const MEMBERS = [
  { initials: "AC", name: "Alex Chen", color: "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300", status: "submitted" },
  { initials: "MP", name: "Maya Patel", color: "bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300", status: "submitted" },
  { initials: "JS", name: "Jordan Smith", color: "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300", status: "submitted" },
  { initials: "SL", name: "Sam Lee", color: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300", status: "submitted" },
  { initials: "PK", name: "Priya Kumar", color: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300", status: "waiting" },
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

function ClockIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} className="h-7 w-7">
      <circle cx="12" cy="12" r="9" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 7v5l3 3" />
    </svg>
  );
}

export default function WaitingRoomPage() {
  const submittedCount = MEMBERS.filter((m) => m.status === "submitted").length;
  const remaining = MEMBERS.length - submittedCount;
  const progress = (submittedCount / MEMBERS.length) * 100;

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50 dark:bg-black">
      <MeetupHeader />

      <main className="mx-auto w-full max-w-xl flex-1 px-8 py-16 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-400">
          <ClockIcon />
        </div>
        <h1 className="mt-5 text-3xl font-semibold text-zinc-900 dark:text-zinc-50">
          {submittedCount} of {MEMBERS.length} members responded
        </h1>
        <p className="mt-2 text-zinc-500 dark:text-zinc-400">
          Waiting for {remaining} more member{remaining === 1 ? "" : "s"} to submit
          their preferences.
        </p>

        <div className="mt-8 rounded-2xl border border-zinc-200 bg-white p-6 text-left dark:border-zinc-800 dark:bg-zinc-950">
          <div className="h-2 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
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
                  <span className="flex items-center gap-1.5 text-sm font-medium text-amber-600 dark:text-amber-400">
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                    Waiting
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>

        <Link
          href="/meetups/recommendations"
          className="mt-6 flex w-full items-center justify-center rounded-lg bg-blue-600 px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-blue-700"
        >
          View results →
        </Link>
        <p className="mt-3 text-sm text-zinc-500 dark:text-zinc-400">
           Early results are available as more members respond. Final results improve as more members
          respond.
        </p>
      </main>
    </div>
  );
}
