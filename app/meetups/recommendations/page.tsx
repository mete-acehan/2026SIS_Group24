"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import type { MapFocus, MapMember, MapVenue } from "@/components/map/MeetupMap";
import { DEMO_MEETUP_MEMBERS, type MeetupMember } from "@/lib/meetups/fixtures";
import type { MeetingPointCandidate, MidpointResponse } from "@/types/midpoint";
import { MeetupHeader } from "../_components/meetup-header";

// MapLibre needs `window`, so the map is only rendered in the browser.
const MeetupMap = dynamic(() => import("@/components/map/MeetupMap"), {
  ssr: false,
  loading: () => (
    <div className="absolute inset-0 animate-pulse bg-zinc-100 dark:bg-zinc-900" />
  ),
});

type LoadState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; data: MidpointResponse };

// Journeys within this many minutes of each other count as evenly spread.
const EVEN_SPREAD_MINUTES = 15;

async function fetchMeetingPoints(members: MeetupMember[]): Promise<MidpointResponse> {
  const response = await fetch("/api/midpoint", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      participants: members.map((member) => ({
        name: member.name,
        location: member.location,
      })),
      preferences: { transportMode: "public_transport" },
    }),
  });
  const body = await response.json();

  if (!response.ok) {
    throw new Error(body.error ?? "Could not load recommendations.");
  }

  return body as MidpointResponse;
}

function venueId(candidate: MeetingPointCandidate): string {
  return candidate.location.sourceId ?? candidate.name;
}

function formatMinutes(minutes: number): string {
  return `${Math.round(minutes)} min`;
}

function scoreColor(score: number) {
  if (score >= 75) return "text-emerald-500";
  if (score >= 60) return "text-blue-500";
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

function VenueCard({
  venue,
  rank,
  members,
  selected,
  onSelect,
}: {
  venue: MeetingPointCandidate;
  rank: number;
  members: MeetupMember[];
  selected: boolean;
  onSelect: () => void;
}) {
  const stats = venue.travelStats;
  const evenlySpread = stats !== undefined && stats.rangeMinutes <= EVEN_SPREAD_MINUTES;

  return (
    <div
      className={`rounded-2xl border bg-white p-5 dark:bg-zinc-950 ${
        selected
          ? "border-blue-500"
          : "border-zinc-200 dark:border-zinc-800"
      }`}
    >
      <div className="flex items-start justify-between">
        <button
          type="button"
          onClick={onSelect}
          aria-pressed={selected}
          className="flex items-start gap-3 text-left"
        >
          <span className="mt-0.5 flex h-6 w-6 flex-none items-center justify-center rounded-full bg-zinc-100 text-xs font-medium text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400">
            {rank}
          </span>
          <div>
            <h3 className="text-base font-semibold text-zinc-900 hover:text-blue-600 dark:text-zinc-50 dark:hover:text-blue-400">
              {venue.name}
            </h3>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Transport hub · Show on map
            </p>
          </div>
        </button>
        <div className="flex flex-col items-center">
          <ScoreRing score={venue.fairnessScore ?? 0} />
          <span className="mt-1 text-[11px] font-medium tracking-wide text-zinc-400 dark:text-zinc-500">
            MeetScore
          </span>
        </div>
      </div>

      {stats && (
        <>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-lg bg-zinc-50 px-3 py-2 dark:bg-zinc-900">
              <p className="text-[11px] font-medium tracking-wide text-zinc-400 dark:text-zinc-500">
                AVG TRAVEL
              </p>
              <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                {formatMinutes(stats.averageMinutes)}
              </p>
            </div>
            <div className="rounded-lg bg-zinc-50 px-3 py-2 dark:bg-zinc-900">
              <p className="text-[11px] font-medium tracking-wide text-zinc-400 dark:text-zinc-500">
                LONGEST
              </p>
              <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                {formatMinutes(stats.maxMinutes)}
              </p>
            </div>
          </div>

          <p
            className={`mt-3 flex items-center gap-1.5 text-sm font-medium ${
              evenlySpread
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-amber-600 dark:text-amber-400"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                evenlySpread ? "bg-emerald-500" : "bg-amber-400"
              }`}
            />
            Journeys within {formatMinutes(stats.rangeMinutes)} of each other
          </p>
        </>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        {venue.travelEstimates?.map((estimate, index) => (
          <span
            key={members[index]?.id ?? index}
            title={members[index]?.name}
            className="rounded-full border border-zinc-200 px-2.5 py-1 text-xs text-zinc-600 dark:border-zinc-800 dark:text-zinc-400"
          >
            {members[index]?.initials} · {formatMinutes(estimate.durationMinutes)}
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

function VenueCardSkeleton() {
  return (
    <div className="h-64 animate-pulse rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950" />
  );
}

export default function RecommendationsPage() {
  const members = DEMO_MEETUP_MEMBERS;
  const [mapMode, setMapMode] = useState<MapFocus>("venue");
  const [loadState, setLoadState] = useState<LoadState>({ status: "loading" });
  const [requestId, setRequestId] = useState(0);
  const [selectedVenueId, setSelectedVenueId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    fetchMeetingPoints(members).then(
      (data) => {
        if (!cancelled) setLoadState({ status: "ready", data });
      },
      (error: unknown) => {
        if (!cancelled) {
          setLoadState({
            status: "error",
            message: error instanceof Error ? error.message : "Could not load recommendations.",
          });
        }
      },
    );

    return () => {
      cancelled = true;
    };
  }, [members, requestId]);

  const venues = useMemo(
    () =>
      loadState.status === "ready"
        ? [loadState.data.recommendation, ...loadState.data.alternatives]
        : [],
    [loadState],
  );

  const mapMembers = useMemo<MapMember[]>(() => {
    if (loadState.status !== "ready") return [];

    return members.map((member, index) => ({
      id: member.id,
      name: member.name,
      initials: member.initials,
      avatarTone: member.avatarTone,
      coordinates: loadState.data.participants[index].location.coordinates,
    }));
  }, [loadState, members]);

  const mapVenues = useMemo<MapVenue[]>(
    () =>
      venues.map((venue, index) => ({
        id: venueId(venue),
        rank: index + 1,
        name: venue.name,
        coordinates: venue.location.coordinates,
      })),
    [venues],
  );

  const selectedVenue =
    venues.find((venue) => venueId(venue) === selectedVenueId) ?? venues[0];
  const usesEstimates = venues.some((venue) =>
    venue.travelEstimates?.some((estimate) => estimate.source === "estimate"),
  );

  function retry() {
    setLoadState({ status: "loading" });
    setRequestId((id) => id + 1);
  }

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
              Based on {members.length} members&apos; starting locations.
              {loadState.status === "ready" &&
                (usesEstimates
                  ? " Travel times are approximate."
                  : " Travel times from live TfNSW journeys.")}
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
            {loadState.status === "loading" &&
              [0, 1, 2].map((index) => <VenueCardSkeleton key={index} />)}

            {loadState.status === "error" && (
              <div className="rounded-2xl border border-red-200 bg-white p-5 dark:border-red-900 dark:bg-zinc-950">
                <p className="text-sm font-medium text-red-600 dark:text-red-400">
                  {loadState.message}
                </p>
                <button
                  type="button"
                  onClick={retry}
                  className="mt-3 rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-900 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-100 dark:hover:bg-zinc-900"
                >
                  Try again
                </button>
              </div>
            )}

            {venues.map((venue, index) => (
              <VenueCard
                key={venueId(venue)}
                venue={venue}
                rank={index + 1}
                members={members}
                selected={venue === selectedVenue}
                onSelect={() => setSelectedVenueId(venueId(venue))}
              />
            ))}
          </div>

          <div className="relative min-h-[520px] overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-50 lg:sticky lg:top-6 lg:h-[calc(100vh-3rem)] dark:border-zinc-800 dark:bg-zinc-900">
            <MeetupMap
              members={mapMembers}
              venues={mapVenues}
              selectedVenueId={selectedVenue ? venueId(selectedVenue) : ""}
              focus={mapMode}
              onSelectVenue={setSelectedVenueId}
            />

            <div className="absolute right-4 top-4 z-10 flex overflow-hidden rounded-full border border-zinc-200 bg-white text-xs font-medium shadow-sm dark:border-zinc-700 dark:bg-zinc-950">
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

            {selectedVenue && (
              <div className="absolute left-4 top-4 z-10 rounded-lg bg-white px-3 py-2 shadow-sm dark:bg-zinc-950">
                <p className="text-sm font-medium text-zinc-900 dark:text-zinc-50">
                  {selectedVenue.name}
                </p>
                {selectedVenue.travelStats && (
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Avg {formatMinutes(selectedVenue.travelStats.averageMinutes)} · longest{" "}
                    {formatMinutes(selectedVenue.travelStats.maxMinutes)}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
