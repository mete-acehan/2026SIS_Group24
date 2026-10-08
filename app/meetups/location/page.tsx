"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import type { LocationSelection, LocationType, TransportMode } from "@/types/prototype";

import { MeetupHeader } from "../_components/meetup-header";
import { useMeetupFlow } from "../_state/MeetupFlowProvider";

const DAYS = [
  { id: "tue-15", label: "Tuesday, 15 April", availability: "3:00 PM onwards" },
  { id: "wed-16", label: "Wednesday, 16 April", availability: "2:00 PM – 6:00 PM" },
  { id: "thu-17", label: "Thursday, 17 April", availability: "3:00 PM onwards" },
];

const LOCATIONS: { type: LocationType; label: string; detail: string; icon: string }[] = [
  { type: "home", label: "Home", detail: "Newtown", icon: "⌂" },
  { type: "work", label: "Work", detail: "Sydney CBD", icon: "▦" },
  { type: "campus", label: "Campus", detail: "UTS City Campus", icon: "◇" },
  { type: "other", label: "Other", detail: "Enter an address", icon: "+" },
];

const TRANSPORTS: { id: TransportMode; label: string; icon: string }[] = [
  { id: "public-transport", label: "Public transport", icon: "▣" },
  { id: "driving", label: "Driving", icon: "◉" },
  { id: "walking", label: "Walking", icon: "♙" },
  { id: "cycling", label: "Cycling", icon: "○" },
];

export default function LocationPage() {
  const router = useRouter();
  const { state, dispatch } = useMeetupFlow();
  const [locations, setLocations] = useState<LocationSelection[]>(state.locations);
  const [error, setError] = useState("");

  function selectionFor(dayId: string) {
    return locations.find((location) => location.dayId === dayId) ?? {
      dayId,
      locationType: "home" as const,
      label: "Newtown",
      transport: "public-transport" as const,
    };
  }

  function update(dayId: string, patch: Partial<LocationSelection>) {
    const next = { ...selectionFor(dayId), ...patch };
    setLocations((current) => [...current.filter((location) => location.dayId !== dayId), next]);
    if (error) setError("");
  }

  function continueFlow() {
    const nextLocations = DAYS.map((day) => selectionFor(day.id));
    if (nextLocations.some((location) => location.locationType === "other" && !location.label.trim())) {
      setError("Enter an address for each custom starting location.");
      return;
    }
    dispatch({ type: "save-locations", locations: nextLocations });
    router.push("/meetups/preferences");
  }

  return (
    <div className="min-h-screen bg-zinc-50">
      <MeetupHeader backHref="/meetups/availability" flowStep={2} />
      <main className="mx-auto w-full max-w-4xl px-5 py-8 sm:px-8 sm:py-10">
        <p className="text-sm font-semibold tracking-wide text-blue-600">{state.draft.name.toUpperCase()} · ALEX CHEN</p>
        <h1 className="mt-1 text-3xl font-semibold text-zinc-900">Where will you be coming from?</h1>
        <p className="mt-2 max-w-2xl text-zinc-500">Tell us where you will actually be during each available window so travel comparisons are fair.</p>

        <div className="mt-7 space-y-5">
          {DAYS.map((day) => {
            const selected = selectionFor(day.id);
            return (
              <section key={day.id} aria-labelledby={`${day.id}-heading`} className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6">
                <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between"><h2 id={`${day.id}-heading`} className="font-semibold text-zinc-900">{day.label}</h2><span className="text-sm text-blue-700">Available {day.availability}</span></div>
                <fieldset className="mt-5"><legend className="text-xs font-semibold tracking-wide text-zinc-500">YOUR LOCATION</legend><div className="mt-2 grid grid-cols-2 gap-3 lg:grid-cols-4">{LOCATIONS.map((option) => {
                  const active = selected.locationType === option.type;
                  return <button key={option.type} type="button" aria-pressed={active} onClick={() => update(day.id, { locationType: option.type, label: option.type === "other" ? (selected.locationType === "other" ? selected.label : "") : option.detail })} className={`min-h-20 rounded-xl border p-3 text-left ${active ? "border-blue-500 bg-blue-50" : "border-zinc-200 hover:border-zinc-300"}`}><span className="text-lg text-blue-600">{option.icon}</span><span className="mt-1 block text-sm font-semibold text-zinc-900">{option.label}</span><span className="block text-xs text-zinc-500">{option.detail}</span></button>;
                })}</div>{selected.locationType === "other" ? <div className="mt-3"><label htmlFor={`${day.id}-custom-location`} className="block text-sm text-zinc-600">Starting address</label><input id={`${day.id}-custom-location`} type="text" value={selected.label} onChange={(event) => update(day.id, { label: event.target.value })} placeholder="Enter a suburb or address" aria-invalid={Boolean(error) && !selected.label.trim()} aria-describedby={error ? "location-form-error" : undefined} className="mt-2 w-full rounded-lg border border-zinc-300 px-4 py-2.5 text-zinc-900 placeholder:text-zinc-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500" /></div> : null}</fieldset>
                <fieldset className="mt-5"><legend className="text-xs font-semibold tracking-wide text-zinc-500">HOW WILL YOU TRAVEL?</legend><div className="mt-2 grid grid-cols-2 gap-2 lg:grid-cols-4">{TRANSPORTS.map((option) => {
                  const active = selected.transport === option.id;
                  return <button key={option.id} type="button" aria-pressed={active} onClick={() => update(day.id, { transport: option.id })} className={`min-h-11 rounded-lg border px-3 py-2 text-sm font-medium ${active ? "border-blue-500 bg-blue-50 text-blue-700" : "border-zinc-200 text-zinc-700 hover:border-zinc-300"}`}><span aria-hidden="true" className="mr-1.5">{option.icon}</span>{option.label}</button>;
                })}</div></fieldset>
              </section>
            );
          })}
        </div>

        {error ? <p id="location-form-error" role="alert" className="mt-6 rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p> : null}

        <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
          <Link href="/meetups/availability" className="rounded-lg border border-zinc-300 px-5 py-2.5 text-center text-sm font-medium text-zinc-700 hover:bg-white">← Back</Link>
          <button type="button" onClick={continueFlow} className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700">Next: preferences →</button>
        </div>
      </main>
    </div>
  );
}
