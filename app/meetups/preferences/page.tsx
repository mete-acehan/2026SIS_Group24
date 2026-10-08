"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { MeetupHeader } from "../_components/meetup-header";
import { CheckIcon } from "../_components/prototype-ui";
import { useMeetupFlow } from "../_state/MeetupFlowProvider";

const VENUES = [
  { label: "Library", icon: "▥", detail: "Quiet, reliable study space" },
  { label: "Study room", icon: "□", detail: "Private and bookable" },
  { label: "Quiet café", icon: "◡", detail: "Relaxed with refreshments" },
  { label: "Campus space", icon: "◇", detail: "Convenient university facilities" },
];

const REQUIREMENTS = ["Free or low cost", "Wi-Fi", "Power outlets", "Near public transport", "Quiet environment", "Bookable in advance"];

export default function PreferencesPage() {
  const router = useRouter();
  const { state, dispatch } = useMeetupFlow();
  const [venueTypes, setVenueTypes] = useState(state.preferences.venueTypes);
  const [requirements, setRequirements] = useState(state.preferences.requirements);
  const [maxTravelMinutes, setMaxTravelMinutes] = useState(state.preferences.maxTravelMinutes);

  function toggle(value: string, values: string[], setter: (next: string[]) => void) {
    setter(values.includes(value) ? values.filter((item) => item !== value) : [...values, value]);
  }

  function submit() {
    dispatch({ type: "save-preferences", preferences: { venueTypes, requirements, maxTravelMinutes } });
    dispatch({ type: "set-participant-status", participantId: state.currentParticipantId, status: "submitted" });
    router.push("/meetups/waiting");
  }

  return (
    <div className="min-h-screen bg-zinc-50">
      <MeetupHeader backHref="/meetups/location" flowStep={3} />
      <main className="mx-auto w-full max-w-4xl px-5 py-8 sm:px-8 sm:py-10">
        <p className="text-sm font-semibold tracking-wide text-blue-600">{state.draft.name.toUpperCase()} · ALEX CHEN</p>
        <h1 className="mt-1 text-3xl font-semibold text-zinc-900">What works best for you?</h1>
        <p className="mt-2 text-zinc-500">Choose any venue types and practical requirements that matter to you.</p>

        <section aria-labelledby="venue-heading" className="mt-7 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6">
          <h2 id="venue-heading" className="font-semibold text-zinc-900">Preferred venue types</h2>
          <p className="mt-1 text-sm text-zinc-500">Select all that apply.</p>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">{VENUES.map((venue) => {
            const selected = venueTypes.includes(venue.label);
            return <button key={venue.label} type="button" aria-pressed={selected} onClick={() => toggle(venue.label, venueTypes, setVenueTypes)} className={`relative min-h-28 rounded-xl border p-4 text-left ${selected ? "border-blue-500 bg-blue-50" : "border-zinc-200 hover:border-zinc-300"}`}>{selected ? <span className="absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full bg-blue-600 text-white"><CheckIcon /></span> : null}<span className="text-xl text-blue-600">{venue.icon}</span><span className="mt-2 block text-sm font-semibold text-zinc-900">{venue.label}</span><span className="mt-1 block text-xs leading-5 text-zinc-500">{venue.detail}</span></button>;
          })}</div>
        </section>

        <section aria-labelledby="requirements-heading" className="mt-5 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6">
          <h2 id="requirements-heading" className="font-semibold text-zinc-900">Requirements</h2>
          <div className="mt-4 flex flex-wrap gap-2">{REQUIREMENTS.map((requirement) => {
            const selected = requirements.includes(requirement);
            return <button key={requirement} type="button" aria-pressed={selected} onClick={() => toggle(requirement, requirements, setRequirements)} className={`min-h-11 rounded-full border px-4 py-2 text-sm font-medium ${selected ? "border-blue-500 bg-blue-50 text-blue-700" : "border-zinc-200 text-zinc-600 hover:border-zinc-300"}`}>{selected ? "✓ " : ""}{requirement}</button>;
          })}</div>
        </section>

        <section aria-labelledby="travel-heading" className="mt-5 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6">
          <div className="flex items-center justify-between gap-4"><div><h2 id="travel-heading" className="font-semibold text-zinc-900">Maximum travel time</h2><p className="mt-1 text-sm text-zinc-500">How far would you comfortably travel?</p></div><strong className="text-blue-700">{maxTravelMinutes} min</strong></div>
          <input aria-label="Maximum travel time in minutes" type="range" min="10" max="90" step="5" value={maxTravelMinutes} onInput={(event) => setMaxTravelMinutes(Number(event.currentTarget.value))} className="travel-range mt-5 w-full accent-blue-600" />
          <div className="mt-4 grid grid-cols-4 gap-2">{[15, 30, 45, 60].map((minutes) => <button key={minutes} type="button" aria-pressed={maxTravelMinutes === minutes} onClick={() => setMaxTravelMinutes(minutes)} className={`min-h-10 rounded-lg border px-2 text-sm ${maxTravelMinutes === minutes ? "border-blue-500 bg-blue-50 text-blue-700" : "border-zinc-200 text-zinc-600"}`}>{minutes} min</button>)}</div>
        </section>

        <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
          <Link href="/meetups/location" className="rounded-lg border border-zinc-300 px-5 py-2.5 text-center text-sm font-medium text-zinc-700 hover:bg-white">← Back</Link>
          <button type="button" onClick={submit} className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700">Submit preferences →</button>
        </div>
      </main>
    </div>
  );
}
