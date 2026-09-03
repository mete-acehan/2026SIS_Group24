"use client";

import Link from "next/link";
import { useState } from "react";

const PURPOSES = [
  { id: "group-study", label: "Group Study", icon: "📚" },
  { id: "assignment-work", label: "Assignment Work", icon: "💻" },
  { id: "presentation-practice", label: "Presentation Practice", icon: "🎤" },
  { id: "casual-meetup", label: "Casual Meetup", icon: "☕" },
  { id: "custom", label: "Custom", icon: "✏️" },
] as const;

const DURATIONS = [
  "30 min",
  "1 hour",
  "1.5 hours",
  "2 hours",
  "2.5 hours",
  "3 hours",
  "4+ hours",
] as const;

function toDatetimeLocalValue(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default function CreateMeetupPage() {
  const [name, setName] = useState("");
  const [purpose, setPurpose] = useState<(typeof PURPOSES)[number]["id"]>(
    "assignment-work",
  );
  const [now] = useState(() => toDatetimeLocalValue(new Date()));
  const [earliestStart, setEarliestStart] = useState(now);
  const [latestEnd, setLatestEnd] = useState(() =>
    toDatetimeLocalValue(new Date(Date.now() + 5 * 60 * 60 * 1000)),
  );
  const [duration, setDuration] = useState<(typeof DURATIONS)[number]>(
    "2 hours",
  );

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    console.log({ name, purpose, earliestStart, latestEnd, duration });
  }

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50 dark:bg-black">
      <header className="flex items-center justify-between border-b border-zinc-200 bg-white px-8 py-4 dark:border-zinc-800 dark:bg-black">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white">
            <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4">
              <circle cx="6" cy="6" r="2" />
              <circle cx="18" cy="6" r="2" />
              <circle cx="6" cy="18" r="2" />
              <circle cx="18" cy="18" r="2" />
            </svg>
          </span>
          <span className="text-lg font-semibold tracking-wide text-zinc-900 dark:text-zinc-50">
            CONVENE
          </span>
        </div>
        <div className="flex items-center gap-6">
          <Link
            href="/"
            className="text-sm text-zinc-500 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-200"
          >
            ← Back
          </Link>
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-100 text-sm font-medium text-blue-700 dark:bg-blue-950 dark:text-blue-300">
            AC
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-8 py-12">
        <h1 className="text-3xl font-semibold text-zinc-900 dark:text-zinc-50">
          Create a meetup
        </h1>
        <p className="mt-2 text-zinc-500 dark:text-zinc-400">
          Set up your meetup and invite members to share their availability
          and preferences.
        </p>

        <form
          onSubmit={handleSubmit}
          className="mt-8 rounded-2xl border border-zinc-200 bg-white p-8 dark:border-zinc-800 dark:bg-zinc-950"
        >
          <label className="block text-sm font-medium text-zinc-900 dark:text-zinc-100">
            Meetup name
          </label>
          <input
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="e.g. Meetup for SIS project"
            className="mt-2 w-full rounded-lg border border-zinc-300 px-4 py-2.5 text-zinc-900 placeholder:text-zinc-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
          />

          <fieldset className="mt-8">
            <legend className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
              Meeting purpose
            </legend>
            <div className="mt-2 grid grid-cols-5 gap-3">
              {PURPOSES.map((option) => {
                const selected = option.id === purpose;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setPurpose(option.id)}
                    className={`flex flex-col items-center gap-2 rounded-xl border px-3 py-4 text-center text-sm transition-colors ${
                      selected
                        ? "border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300"
                        : "border-zinc-200 text-zinc-700 hover:border-zinc-300 dark:border-zinc-700 dark:text-zinc-300"
                    }`}
                  >
                    <span className="text-xl">{option.icon}</span>
                    {option.label}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <fieldset className="mt-8">
            <legend className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
              Date and time window
            </legend>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
              Members will mark their availability within this window.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm text-zinc-600 dark:text-zinc-400">
                  Earliest possible start
                </label>
                <input
                  type="datetime-local"
                  value={earliestStart}
                  min={now}
                  onChange={(event) => setEarliestStart(event.target.value)}
                  className="mt-2 w-full rounded-lg border border-zinc-300 px-4 py-2.5 text-zinc-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-sm text-zinc-600 dark:text-zinc-400">
                  Latest possible end
                </label>
                <input
                  type="datetime-local"
                  value={latestEnd}
                  min={earliestStart}
                  onChange={(event) => setLatestEnd(event.target.value)}
                  className="mt-2 w-full rounded-lg border border-zinc-300 px-4 py-2.5 text-zinc-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                />
              </div>
            </div>
          </fieldset>

          <fieldset className="mt-8">
            <legend className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
              Expected duration
            </legend>
            <div className="mt-2 grid grid-cols-5 gap-3">
              {DURATIONS.map((option) => {
                const selected = option === duration;
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setDuration(option)}
                    className={`rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                      selected
                        ? "border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300"
                        : "border-zinc-200 text-zinc-700 hover:border-zinc-300 dark:border-zinc-700 dark:text-zinc-300"
                    }`}
                  >
                    {option}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="mt-10 flex items-center justify-between">
            <Link
              href="/"
              className="text-sm font-medium text-zinc-500 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-200"
            >
              Cancel
            </Link>
            <button
              type="submit"
              className="flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700"
            >
              Create & Invite Group →
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
