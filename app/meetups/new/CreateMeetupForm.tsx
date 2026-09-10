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

type CreateMeetupFormProps = {
  initialEarliestStart: string;
  initialLatestEnd: string;
};

export function CreateMeetupForm({
  initialEarliestStart,
  initialLatestEnd,
}: CreateMeetupFormProps) {
  const [name, setName] = useState("");
  const [purpose, setPurpose] = useState<(typeof PURPOSES)[number]["id"]>(
    "assignment-work",
  );
  const [earliestStart, setEarliestStart] = useState(initialEarliestStart);
  const [latestEnd, setLatestEnd] = useState(initialLatestEnd);
  const [duration, setDuration] = useState<(typeof DURATIONS)[number]>("2 hours");

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    console.log({ name, purpose, earliestStart, latestEnd, duration });
  }

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50">
      <header className="flex items-center justify-between border-b border-zinc-200 bg-white px-8 py-4">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white">
            <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4">
              <circle cx="6" cy="6" r="2" />
              <circle cx="18" cy="6" r="2" />
              <circle cx="6" cy="18" r="2" />
              <circle cx="18" cy="18" r="2" />
            </svg>
          </span>
          <span className="text-lg font-semibold tracking-wide text-zinc-900">
            CONVENE
          </span>
        </div>
        <div className="flex items-center gap-6">
          <Link href="/" className="text-sm text-zinc-500 hover:text-zinc-700">
            ← Back
          </Link>
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-100 text-sm font-medium text-blue-700">
            AC
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-8 py-12">
        <h1 className="text-3xl font-semibold text-zinc-900">Create a meetup</h1>
        <p className="mt-2 text-zinc-500">
          Set up your meetup and invite members to share their availability and
          preferences.
        </p>

        <form
          onSubmit={handleSubmit}
          className="mt-8 rounded-2xl border border-zinc-200 bg-white p-8"
        >
          <label className="block text-sm font-medium text-zinc-900">
            Meetup name
          </label>
          <input
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="e.g. Meetup for SIS project"
            className="mt-2 w-full rounded-lg border border-zinc-300 px-4 py-2.5 text-zinc-900 placeholder:text-zinc-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />

          <fieldset className="mt-8">
            <legend className="text-sm font-medium text-zinc-900">Meeting purpose</legend>
            <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {PURPOSES.map((option) => {
                const selected = option.id === purpose;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setPurpose(option.id)}
                    className={`flex min-h-20 flex-col items-center justify-center gap-2 rounded-xl border px-3 py-4 text-center text-sm transition-colors ${
                      selected
                        ? "border-blue-500 bg-blue-50 text-blue-700"
                        : "border-zinc-200 text-zinc-700 hover:border-zinc-300"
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
            <legend className="text-sm font-medium text-zinc-900">
              Date and time window
            </legend>
            <p className="mt-1 text-sm text-zinc-500">
              Members will mark their availability within this window.
            </p>
            <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-sm text-zinc-600">
                  Earliest possible start
                </label>
                <input
                  type="datetime-local"
                  value={earliestStart}
                  min={initialEarliestStart}
                  onChange={(event) => setEarliestStart(event.target.value)}
                  className="mt-2 w-full rounded-lg border border-zinc-300 px-4 py-2.5 text-zinc-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm text-zinc-600">
                  Latest possible end
                </label>
                <input
                  type="datetime-local"
                  value={latestEnd}
                  min={earliestStart}
                  onChange={(event) => setLatestEnd(event.target.value)}
                  className="mt-2 w-full rounded-lg border border-zinc-300 px-4 py-2.5 text-zinc-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
            </div>
          </fieldset>

          <fieldset className="mt-8">
            <legend className="text-sm font-medium text-zinc-900">
              Expected duration
            </legend>
            <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
              {DURATIONS.map((option) => {
                const selected = option === duration;
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setDuration(option)}
                    className={`min-h-11 rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                      selected
                        ? "border-blue-500 bg-blue-50 text-blue-700"
                        : "border-zinc-200 text-zinc-700 hover:border-zinc-300"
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
              className="text-sm font-medium text-zinc-500 hover:text-zinc-700"
            >
              Cancel
            </Link>
            <button
              type="submit"
              className="flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700"
            >
              Create &amp; Invite Group →
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
