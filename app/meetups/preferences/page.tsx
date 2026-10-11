"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { MeetupHeader } from "../_components/meetup-header";
import { CheckIcon } from "../_components/prototype-ui";
import { useMeetupFlow } from "../_state/MeetupFlowProvider";
import { availabilitySlotIdToIso } from "@/lib/meetings/availability-client";
import { meetingRequest } from "@/lib/meetings/client";

const VENUES = [
  { label: "Coffee", icon: "◡", detail: "Cafés and coffee shops" },
  { label: "Food", icon: "▥", detail: "Restaurants and casual dining" },
  { label: "Activities", icon: "◇", detail: "Leisure and activity venues" },
  { label: "Other", icon: "□", detail: "Libraries and other meeting spaces" },
];

const REQUIREMENTS = ["Wheelchair accessible", "Open late", "Free or low cost"];

export default function PreferencesPage() {
  const router = useRouter();
  const { state, dispatch, session, sessionReady, updateSession } = useMeetupFlow();
  const [venueTypes, setVenueTypes] = useState<string[]>([]);
  const [requirements, setRequirements] = useState<string[]>([]);
  const [maxTravelMinutes, setMaxTravelMinutes] = useState(state.preferences.maxTravelMinutes);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  function toggle(value: string, values: string[], setter: (next: string[]) => void) {
    setter(values.includes(value) ? values.filter((item) => item !== value) : [...values, value]);
  }

  async function submit() {
    if (!session || !sessionReady) {
      setError("Your meeting session is unavailable. Reopen the invitation and try again.");
      return;
    }
    if (!session.coordinates || session.selectedAvailability.length === 0) {
      setError("Add your availability and starting location before submitting.");
      return;
    }
    const preferences = {
      ...(venueTypes[0]
        ? { activityCategory: venueTypes[0].toLowerCase() as "coffee" | "food" | "activities" | "other" }
        : {}),
      wheelchairAccessible: requirements.includes("Wheelchair accessible"),
      openLate: requirements.includes("Open late"),
      budgetFriendly: requirements.includes("Free or low cost"),
      maxTravelMinutes,
    };
    setPending(true);
    setError("");
    try {
      await meetingRequest(
        `/api/meetings/${encodeURIComponent(session.meetingId)}/settings`,
        session.organizerToken,
        {
          method: "PATCH",
          body: JSON.stringify({
            maxTravelMinutes,
            preferences: {
              activityCategory: preferences.activityCategory,
              wheelchairAccessible: preferences.wheelchairAccessible,
              openLate: preferences.openLate,
              budgetFriendly: preferences.budgetFriendly,
            },
          }),
        },
      );
      await meetingRequest(
        `/api/meetings/${encodeURIComponent(session.meetingId)}/responses`,
        session.organizerInvite.inviteToken,
        {
          method: "POST",
          body: JSON.stringify({
            coordinates: session.coordinates,
            transportMode: session.transportMode,
            preferences,
            availability: session.selectedAvailability.map(availabilitySlotIdToIso),
          }),
        },
      );
      updateSession({ preferences });
      dispatch({ type: "save-preferences", preferences });
      router.push("/meetups/waiting");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Your response could not be saved.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="min-h-screen bg-zinc-50">
      <MeetupHeader backHref="/meetups/location" flowStep={3} />
      <main className="mx-auto w-full max-w-4xl px-5 py-8 sm:px-8 sm:py-10">
        {!sessionReady || !session ? (
          <p role="status" className="rounded-xl bg-white p-6 text-zinc-700">{!sessionReady ? "Loading your meeting…" : "Open your personal invitation link to continue."}</p>
        ) : <>
        <p className="text-sm font-semibold tracking-wide text-blue-600">{state.draft.name.toUpperCase()} · {session.organizerInvite.name.toUpperCase()}</p>
        <h1 className="mt-1 text-3xl font-semibold text-zinc-900">What works best for you?</h1>
        <p className="mt-2 text-zinc-500">Choose any venue types and practical requirements that matter to you.</p>

        <section aria-labelledby="venue-heading" className="mt-7 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6">
          <h2 id="venue-heading" className="font-semibold text-zinc-900">Preferred activity</h2>
          <p className="mt-1 text-sm text-zinc-500">The recommendation engine uses this category when searching for venues.</p>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">{VENUES.map((venue) => {
            const selected = venueTypes.includes(venue.label);
            return <button key={venue.label} type="button" aria-pressed={selected} onClick={() => setVenueTypes(selected ? [] : [venue.label])} className={`relative min-h-28 rounded-xl border p-4 text-left ${selected ? "border-blue-500 bg-blue-50" : "border-zinc-200 hover:border-zinc-300"}`}>{selected ? <span className="absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full bg-blue-600 text-white"><CheckIcon /></span> : null}<span className="text-xl text-blue-600">{venue.icon}</span><span className="mt-2 block text-sm font-semibold text-zinc-900">{venue.label}</span><span className="mt-1 block text-xs leading-5 text-zinc-500">{venue.detail}</span></button>;
          })}</div>
        </section>

        <section aria-labelledby="requirements-heading" className="mt-5 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6">
          <h2 id="requirements-heading" className="font-semibold text-zinc-900">Venue requirements</h2>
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

        {error ? <p role="alert" className="mt-5 rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p> : null}
        <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
          <Link href="/meetups/location" className="rounded-lg border border-zinc-300 px-5 py-2.5 text-center text-sm font-medium text-zinc-700 hover:bg-white">← Back</Link>
          <button type="button" disabled={pending} onClick={() => void submit()} className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-wait disabled:opacity-60">{pending ? "Submitting…" : "Submit response →"}</button>
        </div>
        </>}
      </main>
    </div>
  );
}
