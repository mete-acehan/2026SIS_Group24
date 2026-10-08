"use client";

import Link from "next/link";
import { useState } from "react";

import { MeetupHeader } from "../_components/meetup-header";
import { useMeetupFlow } from "../_state/MeetupFlowProvider";

const ORIGIN = { lat: -33.8688, lon: 151.2093 };
const DESTINATION = { lat: -33.883, lon: 151.2 };

type WalkingRoute = {
  distanceKilometers: number;
  durationSeconds: number;
  maneuvers: { instruction: string; durationSeconds?: number }[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseWalkingRoute(value: unknown): WalkingRoute {
  if (!isRecord(value) || !isRecord(value.trip) || !isRecord(value.trip.summary)) {
    throw new Error("Valhalla returned an invalid route response.");
  }

  const { length, time } = value.trip.summary;
  if (
    typeof length !== "number" ||
    !Number.isFinite(length) ||
    length < 0 ||
    typeof time !== "number" ||
    !Number.isFinite(time) ||
    time < 0
  ) {
    throw new Error("Valhalla returned an invalid route summary.");
  }

  const legs = Array.isArray(value.trip.legs) ? value.trip.legs : [];
  const maneuvers = legs.flatMap((leg) => {
    if (!isRecord(leg) || !Array.isArray(leg.maneuvers)) return [];

    return leg.maneuvers.flatMap((maneuver) => {
      if (
        !isRecord(maneuver) ||
        typeof maneuver.instruction !== "string" ||
        maneuver.instruction.trim().length === 0
      ) {
        return [];
      }

      return [{
        instruction: maneuver.instruction,
        ...(typeof maneuver.time === "number" &&
        Number.isFinite(maneuver.time) &&
        maneuver.time >= 0
          ? { durationSeconds: maneuver.time }
          : {}),
      }];
    });
  });

  return {
    distanceKilometers: length,
    durationSeconds: time,
    maneuvers,
  };
}

function formatDuration(seconds: number) {
  const totalMinutes = Math.round(seconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes} min`;
}

export default function DirectionsPage() {
  const { state } = useMeetupFlow();
  const [feedback, setFeedback] = useState("");
  const [route, setRoute] = useState<WalkingRoute | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recommendation = state.recommendations.find((item) => item.id === (state.confirmedRecommendationId ?? state.selectedRecommendationId)) ?? state.recommendations[0];
  const currentJourney = recommendation.journeys.find((journey) => journey.participantId === state.currentParticipantId) ?? recommendation.journeys[0];

  async function calculateWalkingRoute() {
    setLoading(true);
    setError(null);
    setRoute(null);

    try {
      const response = await fetch("/api/route", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          origin: ORIGIN,
          destination: DESTINATION,
          mode: "pedestrian",
        }),
      });
      const data: unknown = await response.json();

      if (!response.ok) {
        const message =
          isRecord(data) && typeof data.error === "string"
            ? data.error
            : "Unable to calculate walking route.";
        throw new Error(message);
      }

      setRoute(parseWalkingRoute(data));
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to calculate walking route.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-zinc-50">
      <MeetupHeader backHref="/meetups/confirmed" />
      <main className="mx-auto w-full max-w-5xl px-5 py-8 sm:px-8 sm:py-10">
        <p className="text-sm font-semibold tracking-wide text-blue-600">{state.draft.name.toUpperCase()}</p><h1 className="mt-1 text-3xl font-semibold text-zinc-900">Directions to your meetup</h1><p className="mt-2 text-zinc-500">Calculate a walking route from Newtown to UTS Library.</p>
        <div className="mt-7 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-amber-900"><strong>{route ? `Walking time: ${formatDuration(route.durationSeconds)}` : "Walking route not calculated"}</strong><span className="block text-sm text-amber-700 sm:ml-2 sm:inline">{route ? "Estimated by Valhalla; allow extra time for delays." : "Calculate a route to see the current travel time and distance."}</span></div>
        <div className="mt-5">
          <button
            type="button"
            onClick={calculateWalkingRoute}
            disabled={loading}
            className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-blue-400"
          >
            {loading ? "Calculating route..." : "Calculate walking route"}
          </button>
          {loading ? <p role="status" className="mt-2 text-sm text-zinc-600">Calculating walking route with Valhalla…</p> : null}
          {error ? <p role="alert" className="mt-2 text-sm text-red-700">{error}</p> : null}
        </div>

        <div className="mt-5 grid gap-6 lg:grid-cols-[.72fr_1.28fr]">
          <div className="space-y-5">
            <section className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6"><div className="flex gap-4"><div className="flex flex-col items-center"><span className="mt-1 h-3 w-3 rounded-full border-2 border-blue-600 bg-white" /><span className="h-14 w-px bg-blue-200" /><span className="h-3 w-3 rounded-sm bg-blue-600" /></div><div className="flex-1"><div><p className="text-xs font-medium tracking-wide text-zinc-400">FROM</p><p className="font-medium text-zinc-900">{currentJourney.origin}</p></div><div className="mt-7"><p className="text-xs font-medium tracking-wide text-zinc-400">TO</p><p className="font-medium text-zinc-900">{recommendation.name}</p><p className="text-sm text-zinc-500">{recommendation.address}</p></div></div></div><dl className="mt-6 grid grid-cols-3 gap-2 text-center"><div className="rounded-xl bg-zinc-50 p-3"><dt className="text-xs text-zinc-500">Travel</dt><dd className="mt-1 text-sm font-semibold text-zinc-900">Walking</dd></div><div className="rounded-xl bg-zinc-50 p-3"><dt className="text-xs text-zinc-500">Time</dt><dd className="mt-1 text-sm font-semibold text-zinc-900">{route ? formatDuration(route.durationSeconds) : "Not calculated"}</dd></div><div className="rounded-xl bg-zinc-50 p-3"><dt className="text-xs text-zinc-500">Distance</dt><dd className="mt-1 text-sm font-semibold text-zinc-900">{route ? `${route.distanceKilometers.toFixed(2)} km` : "Not calculated"}</dd></div></dl></section>
            <section aria-labelledby="steps-heading" className="rounded-2xl border border-zinc-200 bg-white p-5"><h2 id="steps-heading" className="font-semibold text-zinc-900">Route steps</h2>{loading ? <p role="status" className="mt-4 text-sm text-zinc-500">Loading route steps…</p> : route?.maneuvers.length ? <ol className="mt-4 space-y-4 text-sm">{route.maneuvers.map((maneuver, index) => <li key={`${index}-${maneuver.instruction}`} className="flex gap-3"><span className="font-semibold text-blue-600">{index + 1}</span><div><p className="font-medium text-zinc-800">{maneuver.instruction}</p>{maneuver.durationSeconds !== undefined ? <p className="text-zinc-500">{formatDuration(maneuver.durationSeconds)}</p> : null}</div></li>)}</ol> : <p className="mt-4 text-sm text-zinc-500">{route ? "Steps are unavailable for this route." : "Calculate a route to load its steps."}</p>}</section>
          </div>

          <section aria-label="Illustrative route map preview; it does not show the Valhalla route" className="relative min-h-[360px] overflow-hidden rounded-2xl border border-zinc-200 bg-[#f4f7f3] sm:min-h-[440px] lg:min-h-[480px]">
            <svg aria-labelledby="route-map-title route-map-description" className="absolute inset-0 h-full w-full" role="img" viewBox="0 0 720 520" preserveAspectRatio="xMidYMid slice">
              <title id="route-map-title">Illustrative map from Newtown to UTS Library</title>
              <desc id="route-map-description">Illustration only; this map does not show the calculated Valhalla walking route.</desc>

              <rect width="720" height="520" fill="#f4f7f3" />
              <path d="M-30 112 C126 64 242 83 357 142 C478 204 578 196 760 118" fill="none" stroke="#dfe8df" strokeWidth="72" />
              <path d="M-30 112 C126 64 242 83 357 142 C478 204 578 196 760 118" fill="none" stroke="#ffffff" strokeWidth="54" />
              <path d="M91 560 C126 411 203 314 319 245 C445 170 526 82 570 -30" fill="none" stroke="#dfe8df" strokeWidth="58" />
              <path d="M91 560 C126 411 203 314 319 245 C445 170 526 82 570 -30" fill="none" stroke="#ffffff" strokeWidth="42" />
              <path d="M-20 392 C149 364 258 392 385 450 C476 491 596 491 750 438" fill="none" stroke="#e4ebe3" strokeWidth="46" />
              <path d="M-20 392 C149 364 258 392 385 450 C476 491 596 491 750 438" fill="none" stroke="#ffffff" strokeWidth="32" />
              <path d="M206 -20 C205 85 178 173 112 258 C69 314 56 369 66 548" fill="none" stroke="#e6ece5" strokeWidth="28" />
              <path d="M206 -20 C205 85 178 173 112 258 C69 314 56 369 66 548" fill="none" stroke="#ffffff" strokeWidth="16" />
              <path d="M642 -20 C630 93 644 192 690 285 C722 348 736 421 725 548" fill="none" stroke="#e6ece5" strokeWidth="28" />
              <path d="M642 -20 C630 93 644 192 690 285 C722 348 736 421 725 548" fill="none" stroke="#ffffff" strokeWidth="16" />

              <g fill="none" stroke="#d1dbd1" strokeLinecap="round" strokeWidth="3">
                <path d="M12 220 L171 201 L291 129" />
                <path d="M282 532 L358 398 L489 322 L690 310" />
                <path d="M262 14 L345 102 L469 101" />
                <path d="M395 520 L479 389 L612 355" />
              </g>
              <g fill="#e4eee5">
                <path d="M247 300 C281 270 322 278 344 311 C365 343 345 376 305 380 C270 383 225 340 247 300Z" />
                <path d="M523 221 C555 195 602 205 612 244 C620 277 589 297 551 287 C517 278 498 243 523 221Z" />
              </g>

              <path d="M128 404 C187 371 225 343 275 307 C337 263 398 248 447 215 C504 177 547 135 601 93" fill="none" stroke="#bfdbfe" strokeLinecap="round" strokeWidth="10" />
              <path d="M128 404 C187 371 225 343 275 307 C337 263 398 248 447 215 C504 177 547 135 601 93" fill="none" stroke="#2563eb" strokeDasharray="3 15" strokeLinecap="round" strokeWidth="6" />

              <g transform="translate(128 404)">
                <circle r="13" fill="#ffffff" stroke="#16a34a" strokeWidth="6" />
                <circle r="3" fill="#16a34a" />
              </g>
              <g transform="translate(406 240)">
                <circle r="12" fill="#ffffff" stroke="#2563eb" strokeWidth="6" />
                <circle r="3" fill="#2563eb" />
              </g>
              <g transform="translate(601 93)">
                <path d="M0 -18 C-12 -18 -21 -9 -21 3 C-21 20 0 38 0 38 C0 38 21 20 21 3 C21 -9 12 -18 0 -18Z" fill="#2563eb" />
                <circle cy="3" r="7" fill="#ffffff" />
              </g>

              <g transform="translate(54 426)">
                <rect width="146" height="50" rx="12" fill="#ffffff" stroke="#e4e4e7" />
                <text x="16" y="20" fill="#71717a" fontSize="11" fontWeight="600" letterSpacing="1">START</text>
                <text x="16" y="39" fill="#18181b" fontSize="15" fontWeight="600">Newtown</text>
              </g>
              <g transform="translate(337 260)">
                <rect width="142" height="42" rx="11" fill="#ffffff" stroke="#e4e4e7" />
                <text x="71" y="26" fill="#27272a" fontSize="14" fontWeight="600" textAnchor="middle">Central Station</text>
              </g>
              <g transform="translate(484 16)">
                <rect width="188" height="52" rx="12" fill="#ffffff" stroke="#dbeafe" />
                <text x="16" y="21" fill="#2563eb" fontSize="11" fontWeight="600" letterSpacing="1">DESTINATION</text>
                <text x="16" y="41" fill="#18181b" fontSize="15" fontWeight="600">UTS Library</text>
              </g>
              <g transform="translate(255 326)">
                <rect width="78" height="36" rx="18" fill="#2563eb" />
                <text x="39" y="23" fill="#ffffff" fontSize="13" fontWeight="700" textAnchor="middle">22 min</text>
              </g>

              <g fill="#9ca3af" fontSize="12" fontWeight="500">
                <text x="25" y="93">Camperdown</text>
                <text x="489" y="156">Ultimo</text>
                <text x="548" y="368">Haymarket</text>
                <text x="210" y="472">Erskineville</text>
              </g>
            </svg>
            <p className="absolute bottom-3 left-3 rounded-lg bg-white/90 px-3 py-2 text-xs font-medium text-zinc-700 shadow-sm">Illustrative map — not the calculated Valhalla route.</p>
          </section>
        </div>

        <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between"><Link href="/meetups/confirmed" className="rounded-lg border border-zinc-300 px-5 py-2.5 text-center text-sm font-medium text-zinc-700 hover:bg-white">← Back to meeting</Link><button type="button" onClick={() => setFeedback("Maps preview ready — external navigation is disabled in this frontend demo.")} className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700">Open in Maps ↗</button></div><p role="status" className="mt-3 text-right text-sm text-blue-700">{feedback}</p>
      </main>
    </div>
  );
}
