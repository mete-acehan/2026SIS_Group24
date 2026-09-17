"use client";

import { useState } from "react";
import { MeetupHeader } from "../_components/meetup-header";

type Venue = {
  rank: number;
  name: string;
  address: string;
  time: string;
  score: number;
  avgTravel: string;
  longestTravel: string;
  availability: string;
  allAvailable: boolean;
  tags: string[];
  position: { top: string; left: string };
};

const VENUES: Venue[] = [
  {
    rank: 1,
    name: "UTS Library",
    address: "Building 6, UTS City Campus",
    time: "Tuesday · 4:30 PM",
    score: 92,
    avgTravel: "24 min",
    longestTravel: "31 min",
    availability: "Everyone available",
    allAvailable: true,
    tags: ["Free", "Wi-Fi", "Study space", "Power outlets"],
    position: { top: "42%", left: "37%" },
  },
  {
    rank: 2,
    name: "Strathfield Library",
    address: "Albert Rd, Strathfield NSW",
    time: "Wednesday · 2:00 PM",
    score: 87,
    avgTravel: "28 min",
    longestTravel: "42 min",
    availability: "5 of 6 available",
    allAvailable: false,
    tags: ["Free", "Wi-Fi", "Quiet"],
    position: { top: "60%", left: "60%" },
  },
  {
    rank: 3,
    name: "Burwood Library",
    address: "2 Conder St, Burwood NSW",
    time: "Thursday · 3:00 PM",
    score: 82,
    avgTravel: "31 min",
    longestTravel: "47 min",
    availability: "4 of 6 available",
    allAvailable: false,
    tags: ["Free", "Wi-Fi"],
    position: { top: "70%", left: "25%" },
  },
];

const MEMBER_MARKERS = [
  { initials: "AC", color: "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300", top: "13%", left: "12%" },
  { initials: "MP", color: "bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300", top: "20%", left: "64%" },
  { initials: "JS", color: "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300", top: "50%", left: "82%" },
  { initials: "SL", color: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300", top: "78%", left: "15%" },
  { initials: "PK", color: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300", top: "92%", left: "51%" },
  { initials: "TW", color: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300", top: "89%", left: "86%" },
];

function scoreColor(score: number) {
  if (score >= 90) return "text-emerald-500";
  if (score >= 85) return "text-blue-500";
  return "text-amber-500";
}

function ScoreRing({ score }: { score: number }) {
  const circumference = 2 * Math.PI * 15.5;
  const filled = (score / 100) * circumference;

  return (
    <div className="relative flex h-14 w-14 items-center justify-center">
      <svg viewBox="0 0 36 36" className="h-14 w-14 -rotate-90">
        <circle
          cx="18"
          cy="18"
          r="15.5"
          fill="none"
          strokeWidth="3"
          className="stroke-zinc-200 dark:stroke-zinc-800"
        />
        <circle
          cx="18"
          cy="18"
          r="15.5"
          fill="none"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={`${filled} ${circumference}`}
          className={scoreColor(score)}
          stroke="currentColor"
        />
      </svg>
      <span className="absolute text-sm font-semibold text-zinc-900 dark:text-zinc-50">
        {score}
      </span>
    </div>
  );
}

function VenueCard({ venue, selected }: { venue: Venue; selected: boolean }) {
  return (
    <div
      className={`rounded-2xl border bg-white p-5 dark:bg-zinc-950 ${
        selected
          ? "border-blue-500"
          : "border-zinc-200 dark:border-zinc-800"
      }`}
    >
      <div className="flex items-start justify-between">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex h-6 w-6 flex-none items-center justify-center rounded-full bg-zinc-100 text-xs font-medium text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400">
            {venue.rank}
          </span>
          <div>
            <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
              {venue.name}
            </h3>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              {venue.address}
            </p>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              {venue.time}
            </p>
          </div>
        </div>
        <div className="flex flex-col items-center">
          <ScoreRing score={venue.score} />
          <span className="mt-1 text-[11px] font-medium tracking-wide text-zinc-400 dark:text-zinc-500">
            MeetScore
          </span>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-lg bg-zinc-50 px-3 py-2 dark:bg-zinc-900">
          <p className="text-[11px] font-medium tracking-wide text-zinc-400 dark:text-zinc-500">
            AVG TRAVEL
          </p>
          <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
            {venue.avgTravel}
          </p>
        </div>
        <div className="rounded-lg bg-zinc-50 px-3 py-2 dark:bg-zinc-900">
          <p className="text-[11px] font-medium tracking-wide text-zinc-400 dark:text-zinc-500">
            LONGEST
          </p>
          <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
            {venue.longestTravel}
          </p>
        </div>
      </div>

      <p
        className={`mt-3 flex items-center gap-1.5 text-sm font-medium ${
          venue.allAvailable
            ? "text-emerald-600 dark:text-emerald-400"
            : "text-amber-600 dark:text-amber-400"
        }`}
      >
        <span
          className={`h-1.5 w-1.5 rounded-full ${
            venue.allAvailable ? "bg-emerald-500" : "bg-amber-400"
          }`}
        />
        {venue.availability}
      </p>

      <div className="mt-3 flex flex-wrap gap-2">
        {venue.tags.map((tag) => (
          <span
            key={tag}
            className="rounded-full border border-zinc-200 px-2.5 py-1 text-xs text-zinc-600 dark:border-zinc-800 dark:text-zinc-400"
          >
            {tag}
          </span>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <button
          type="button"
          className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-900 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-100 dark:hover:bg-zinc-900"
        >
          View breakdown
        </button>
        <button
          type="button"
          className="rounded-lg bg-blue-50 px-4 py-2 text-sm font-medium text-blue-700 hover:bg-blue-100 dark:bg-blue-950 dark:text-blue-300 dark:hover:bg-blue-900"
        >
          Vote for this →
        </button>
      </div>
    </div>
  );
}

export default function RecommendationsPage() {
  const [mapMode, setMapMode] = useState<"venue" | "members">("venue");
  const topVenue = VENUES[0];

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50 dark:bg-black">
      <MeetupHeader />

      <main className="mx-auto w-full max-w-6xl flex-1 px-8 py-10">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-semibold tracking-wide text-blue-600 dark:text-blue-400">
              CS ASSIGNMENT SPRINT
            </p>
            <h1 className="mt-1 text-3xl font-semibold text-zinc-900 dark:text-zinc-50">
              Meeting recommendations
            </h1>
            <p className="mt-2 text-zinc-500 dark:text-zinc-400">
              Based on 4 of 6 responses. Results improve as more members submit.
            </p>
          </div>
          <button
            type="button"
            className="flex-none rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700"
          >
            Go to group vote →
          </button>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="flex flex-col gap-4">
            {VENUES.map((venue) => (
              <VenueCard key={venue.name} venue={venue} selected={venue.rank === 1} />
            ))}
          </div>

          <div className="relative min-h-[520px] overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900">
            <div
              className="absolute inset-0"
              style={{
                backgroundImage:
                  "linear-gradient(to right, rgba(0,0,0,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(0,0,0,0.06) 1px, transparent 1px)",
                backgroundSize: "64px 64px",
              }}
            />

            <div className="absolute right-4 top-4 flex overflow-hidden rounded-full border border-zinc-200 bg-white text-xs font-medium shadow-sm dark:border-zinc-700 dark:bg-zinc-950">
              <button
                type="button"
                onClick={() => setMapMode("venue")}
                className={`flex items-center gap-1.5 px-3 py-1.5 ${
                  mapMode === "venue"
                    ? "bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-50"
                    : "text-zinc-500 dark:text-zinc-400"
                }`}
              >
                <span className="h-2 w-2 rounded-full border border-blue-500" />
                Venue
              </button>
              <button
                type="button"
                onClick={() => setMapMode("members")}
                className={`flex items-center gap-1.5 px-3 py-1.5 ${
                  mapMode === "members"
                    ? "bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-50"
                    : "text-zinc-500 dark:text-zinc-400"
                }`}
              >
                <span className="h-2 w-2 rounded-full bg-blue-300" />
                Members
              </button>
            </div>

            <svg className="absolute inset-0 h-full w-full">
              {MEMBER_MARKERS.map((member) => (
                <line
                  key={member.initials}
                  x1={member.left}
                  y1={member.top}
                  x2={topVenue.position.left}
                  y2={topVenue.position.top}
                  stroke="currentColor"
                  strokeWidth={1.5}
                  strokeDasharray="4 4"
                  className="text-blue-300 dark:text-blue-800"
                />
              ))}
            </svg>

            {MEMBER_MARKERS.map((member) => (
              <span
                key={member.initials}
                style={{ top: member.top, left: member.left }}
                className={`absolute flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-xs font-medium shadow-sm ${member.color}`}
              >
                {member.initials}
              </span>
            ))}

            <span
              style={{ top: topVenue.position.top, left: topVenue.position.left }}
              className="absolute flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-blue-600 bg-white dark:bg-zinc-950"
            >
              <span className="h-2.5 w-2.5 rounded-full bg-blue-600" />
            </span>

            <div className="absolute bottom-4 left-4 rounded-lg bg-white px-3 py-2 shadow-sm dark:bg-zinc-950">
              <p className="text-sm font-medium text-zinc-900 dark:text-zinc-50">
                {topVenue.name}
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {topVenue.time}
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
