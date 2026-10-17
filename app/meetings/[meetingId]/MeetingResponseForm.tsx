"use client";

import { useEffect, useMemo, useState } from "react";

import {
  availabilitySlotIdToIso,
  hasConsecutiveAvailability,
  isAvailabilityBlockInWindow,
} from "../../../lib/meetings/availability-client";
import { useAvailabilityDrag } from "../../../lib/meetings/use-availability-drag";
import type { MeetingParticipantData } from "../../../lib/meetings/client";
import { meetingRequest } from "../../../lib/meetings/client";
import type { GeocodedLocation } from "../../../types/location";
import type { TransportMode } from "../../../types/travel";

type Props = {
  meetingId: string;
  token: string;
  availabilityStartsAt: string;
  availabilityEndsAt: string;
  durationMinutes: number;
  participant?: MeetingParticipantData;
  onSubmitted: () => void;
  onCancel?: () => void;
};

const TRANSPORTS: { id: TransportMode; label: string; icon: string }[] = [
  { id: "public_transport", label: "Public transport", icon: "🚌" },
  { id: "driving", label: "Driving", icon: "🚗" },
  { id: "walking", label: "Walking", icon: "🚶" },
  { id: "cycling", label: "Cycling", icon: "🚲" },
];

const ACTIVITIES = [
  { value: "coffee", label: "Coffee", icon: "☕", detail: "Cafés and coffee shops" },
  { value: "food", label: "Food", icon: "🍽️", detail: "Restaurants and casual dining" },
  { value: "activities", label: "Activities", icon: "🎡", detail: "Leisure and activities" },
  { value: "other", label: "Other", icon: "📚", detail: "Libraries and other meeting spaces" },
] as const;

const TIMES = Array.from({ length: 48 }, (_, index) => {
  const hour = Math.floor(index / 2);
  return `${String(hour).padStart(2, "0")}:${index % 2 === 0 ? "00" : "30"}`;
});
const DAYS_PER_WEEK = 7;
const STEPS = ["Availability", "Location & transport", "Preferences"] as const;

type Day = { id: string; weekday: string; date: string };

function getAvailabilityDays(start: string, end: string): Day[] {
  const firstDay = sydneyDatePart(start);
  const lastDay = sydneyDatePart(end);
  const days: Day[] = [];
  for (let day = new Date(`${firstDay}T00:00:00Z`); day <= new Date(`${lastDay}T00:00:00Z`); day.setUTCDate(day.getUTCDate() + 1)) {
    const id = day.toISOString().slice(0, 10);
    const localDate = new Date(`${id}T12:00:00Z`);
    days.push({
      id,
      weekday: new Intl.DateTimeFormat("en-AU", { weekday: "short", timeZone: "UTC" }).format(localDate),
      date: new Intl.DateTimeFormat("en-AU", { day: "numeric", month: "short", timeZone: "UTC" }).format(localDate),
    });
  }
  return days;
}

function sydneyDatePart(value: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Australia/Sydney",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(value));
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function displayTime(value: string): string {
  const hour = Number(value.slice(0, 2));
  const suffix = hour >= 12 ? "PM" : "AM";
  const displayHour = hour % 12 || 12;
  return `${displayHour}:${value.slice(3)} ${suffix}`;
}

function availabilityIsoToSlotId(value: string): string | null {
  const parts = new Intl.DateTimeFormat("en-AU", {
    timeZone: "Australia/Sydney",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(value));
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  if (values.minute !== "00" && values.minute !== "30") return null;
  return `${values.year}-${values.month}-${values.day}-${values.hour}:${values.minute}`;
}

export default function MeetingResponseForm({
  meetingId,
  token,
  availabilityStartsAt,
  availabilityEndsAt,
  durationMinutes,
  participant,
  onSubmitted,
  onCancel,
}: Props) {
  const days = useMemo(
    () => getAvailabilityDays(availabilityStartsAt, availabilityEndsAt),
    [availabilityStartsAt, availabilityEndsAt],
  );
  const [step, setStep] = useState(0);
  const [weekStartIndex, setWeekStartIndex] = useState(0);
  const [availability, setAvailability] = useState<string[]>(() =>
    participant?.availability.flatMap((slot) => {
      const slotId = availabilityIsoToSlotId(slot);
      return slotId && isAvailabilityBlockInWindow(
        slotId,
        availabilityStartsAt,
        availabilityEndsAt,
      )
        ? [slotId]
        : [];
    }) ?? [],
  );
  const [query, setQuery] = useState("");
  const [locations, setLocations] = useState<GeocodedLocation[]>([]);
  const [location, setLocation] = useState<GeocodedLocation | null>(() =>
    participant?.exactLocation
      ? {
          label: "Previously shared location",
          coordinates: participant.exactLocation,
        }
      : null,
  );
  const [transportMode, setTransportMode] = useState<TransportMode>(
    participant?.transportMode ?? "public_transport",
  );
  const [activityCategory, setActivityCategory] = useState(
    participant?.preferences.activityCategory ?? "",
  );
  const [wheelchairAccessible, setWheelchairAccessible] = useState(
    participant?.preferences.wheelchairAccessible ?? false,
  );
  const [openLate, setOpenLate] = useState(
    participant?.preferences.openLate ?? false,
  );
  const [budgetFriendly, setBudgetFriendly] = useState(
    participant?.preferences.budgetFriendly ?? false,
  );
  const [maxTravel, setMaxTravel] = useState<number | null>(
    participant?.preferences.maxTravelMinutes === undefined
      ? 30
      : participant.preferences.maxTravelMinutes,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (token || participant?.exactLocation) return;
    let active = true;
    void fetch("/api/account/profile", { cache: "no-store" })
      .then(async (response) => {
        if (response.status === 401) return;
        if (!response.ok) {
          throw new Error("Your saved starting location could not be loaded. Search for it manually.");
        }
        const payload: unknown = await response.json();
        if (
          !isRecord(payload) ||
          !isRecord(payload.profile) ||
          !isRecord(payload.profile.startingLocation) ||
          typeof payload.profile.startingLocation.latitude !== "number" ||
          typeof payload.profile.startingLocation.longitude !== "number"
        ) return;
        if (active) {
          setLocation({
            label: "Your saved private starting location",
            coordinates: {
              latitude: payload.profile.startingLocation.latitude,
              longitude: payload.profile.startingLocation.longitude,
            },
          });
        }
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : "Your saved starting location could not be loaded.");
        }
      });
    return () => {
      active = false;
    };
  }, [participant?.exactLocation, token]);

  const visibleDays = days.slice(weekStartIndex, weekStartIndex + DAYS_PER_WEEK);
  const firstVisibleDay = visibleDays[0];
  const lastVisibleDay = visibleDays.at(-1);
  const visibleRange = firstVisibleDay && lastVisibleDay
    ? firstVisibleDay.id === lastVisibleDay.id
      ? firstVisibleDay.date
      : `${firstVisibleDay.date} – ${lastVisibleDay.date}`
    : "No dates available";
  const hasMeetingLengthWindow = hasConsecutiveAvailability(availability, durationMinutes);

  const availabilityDrag = useAvailabilityDrag({
    selectedSlotIds: availability,
    onChange: (next) => {
      setAvailability(next);
      setError("");
    },
    isEnabled: (slotId) =>
      isAvailabilityBlockInWindow(slotId, availabilityStartsAt, availabilityEndsAt),
  });

  async function searchLocation(event: React.FormEvent) {
    event.preventDefault();
    if (!query.trim()) {
      setError("Enter an address, suburb, or landmark to search.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/geocode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: query.trim(), limit: 5 }),
      });
      const payload: unknown = await response.json();
      if (!response.ok || !isGeocodeResponse(payload)) {
        throw new Error(
          isRecord(payload) && typeof payload.error === "string"
            ? payload.error
            : "Location search could not be completed.",
        );
      }
      setLocations(payload.results);
      setLocation(null);
      if (payload.results.length === 0) setError("No locations were found. Try a more specific search.");
    } catch (searchError) {
      setError(searchError instanceof Error ? searchError.message : "Location search could not be completed.");
    } finally {
      setBusy(false);
    }
  }

  function nextStep() {
    if (step === 0 && !hasMeetingLengthWindow) {
      setError(`Select consecutive half-hour blocks to cover the ${durationMinutes}-minute meeting.`);
      return;
    }
    if (step === 1 && !location) {
      setError("Search for and select your starting location.");
      return;
    }
    setError("");
    setStep((current) => Math.min(STEPS.length - 1, current + 1));
  }

  async function submit() {
    if (!location || !hasMeetingLengthWindow) {
      setError("Complete your availability and starting location before submitting.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await meetingRequest(
        `/api/meetings/${encodeURIComponent(meetingId)}/responses`,
        token,
        {
          method: "POST",
          body: JSON.stringify({
            coordinates: location.coordinates,
            availability: availability.map(availabilitySlotIdToIso),
            transportMode,
            preferences: {
              ...(activityCategory ? { activityCategory } : {}),
              wheelchairAccessible,
              openLate,
              budgetFriendly,
              maxTravelMinutes: maxTravel,
            },
          }),
        },
      );
      onSubmitted();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Your response could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="response-form-heading" className="mt-7 rounded-2xl border border-zinc-200 bg-white">
      <div className="response-form-inner">
        <p className="text-sm font-semibold tracking-wide text-blue-600">YOUR RESPONSE</p>
        <h2 id="response-form-heading" className="text-2xl font-semibold text-zinc-900">Share your availability</h2>
        <p className="text-sm text-zinc-500">Add your meeting availability, starting location, transport, and venue preferences.</p>

        <nav aria-label="Response steps" className="grid grid-cols-3 gap-2">
          {STEPS.map((label, index) => (
            <button
              key={label}
              type="button"
              onClick={() => {
                if (index < step) setStep(index);
                else if (index === step + 1) nextStep();
              }}
              aria-current={index === step ? "step" : undefined}
              disabled={index > step + 1}
              className={`min-h-11 rounded-lg border px-2 text-xs font-medium sm:text-sm ${index === step ? "border-blue-500 bg-blue-50 text-blue-700" : index < step ? "border-blue-200 text-blue-700" : "border-zinc-200 text-zinc-400"}`}
            >
              <span className="mr-1">{index < step ? "✓" : `${index + 1}.`}</span>{label}
            </button>
          ))}
        </nav>

        {step === 0 ? (
          <section aria-labelledby="availability-heading" className="rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
              <div>
                <h3 id="availability-heading" className="font-semibold text-zinc-900">When are you available?</h3>
                <p className="mt-1 text-sm text-zinc-500">Select 30-minute blocks in Australia/Sydney time. Click and drag to select a run of blocks.</p>
              </div>
              <button type="button" onClick={() => setAvailability([])} className="self-start rounded-lg px-3 py-2 text-sm font-medium text-zinc-500 hover:bg-zinc-100">Clear selections</button>
            </div>

            <nav aria-label="Availability date range" className="mt-4 flex items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-zinc-50 p-2">
              <button type="button" onClick={() => setWeekStartIndex((current) => Math.max(0, current - DAYS_PER_WEEK))} disabled={weekStartIndex === 0} className="min-h-10 rounded-lg px-2 text-sm text-zinc-700 disabled:text-zinc-300" aria-label="Previous week">← Previous</button>
              <p aria-live="polite" className="text-center text-sm font-semibold text-zinc-900">{visibleRange}</p>
              <button type="button" onClick={() => setWeekStartIndex((current) => current + DAYS_PER_WEEK)} disabled={weekStartIndex + DAYS_PER_WEEK >= days.length} className="min-h-10 rounded-lg px-2 text-sm text-zinc-700 disabled:text-zinc-300" aria-label="Next week">Next →</button>
            </nav>

            <div className="mt-3 hidden overflow-auto rounded-xl border border-zinc-200 sm:block">
              <div className="grid min-w-[680px] bg-zinc-50" style={{ gridTemplateColumns: `4rem repeat(${visibleDays.length}, minmax(0, 1fr))` }}>
                <div />
                {visibleDays.map((day) => <div key={day.id} className="border-l border-zinc-200 p-2 text-center"><p className="text-xs font-semibold text-zinc-900">{day.weekday}</p><p className="text-xs text-zinc-500">{day.date}</p></div>)}
              </div>
              {TIMES.map((time) => (
                <div key={time} className="grid min-w-[680px] border-t border-zinc-100" style={{ gridTemplateColumns: `4rem repeat(${visibleDays.length}, minmax(0, 1fr))` }}>
                  <div className="flex items-center justify-center px-1 text-xs text-zinc-500">{displayTime(time)}</div>
                  {visibleDays.map((day) => {
                    const slotId = `${day.id}-${time}`;
                    const selected = availability.includes(slotId);
                    const enabled = isAvailabilityBlockInWindow(slotId, availabilityStartsAt, availabilityEndsAt);
                    return <button key={slotId} type="button" data-availability-slot={slotId} disabled={!enabled} aria-label={`${day.weekday} ${day.date} at ${displayTime(time)}`} aria-pressed={selected} onPointerDown={(event) => availabilityDrag.onPointerDown(event, slotId)} onPointerEnter={(event) => availabilityDrag.onPointerEnter(event, slotId)} onClick={() => availabilityDrag.onClick(slotId)} className={`min-h-9 touch-none select-none border-l border-zinc-100 ${selected ? "bg-blue-600 hover:bg-blue-700" : enabled ? "bg-white hover:bg-blue-50" : "cursor-not-allowed bg-zinc-100"}`}><span className="sr-only">{selected ? "Available" : "Not selected"}</span></button>;
                  })}
                </div>
              ))}
            </div>

            <div className="mt-4 grid gap-3 sm:hidden">
              {visibleDays.map((day) => (
                <fieldset key={day.id} className="rounded-xl border border-zinc-200 p-3">
                  <legend className="px-1 text-sm font-semibold text-zinc-900">{day.weekday}, {day.date}</legend>
                  <div className="grid grid-cols-3 gap-2">
                    {TIMES.map((time) => {
                      const slotId = `${day.id}-${time}`;
                      const selected = availability.includes(slotId);
                      const enabled = isAvailabilityBlockInWindow(slotId, availabilityStartsAt, availabilityEndsAt);
                      return <button key={slotId} type="button" data-availability-slot={slotId} disabled={!enabled} aria-pressed={selected} onPointerDown={(event) => availabilityDrag.onPointerDown(event, slotId)} onPointerEnter={(event) => availabilityDrag.onPointerEnter(event, slotId)} onClick={() => availabilityDrag.onClick(slotId)} className={`min-h-10 touch-none select-none rounded-lg border px-2 text-xs font-medium ${selected ? "border-blue-600 bg-blue-600 text-white" : enabled ? "border-zinc-200 text-zinc-700" : "cursor-not-allowed border-zinc-100 bg-zinc-50 text-zinc-300"}`}>{displayTime(time)}</button>;
                    })}
                  </div>
                </fieldset>
              ))}
            </div>
            <p className="mt-4 rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-800">
              <strong>{availability.length} half-hour blocks</strong> selected
              {!hasMeetingLengthWindow ? ` · select consecutive blocks covering ${durationMinutes} minutes` : " · enough consecutive time selected"}
            </p>
          </section>
        ) : null}

        {step === 1 ? (
          <>
            <form onSubmit={searchLocation} className="rounded-2xl border border-zinc-200 bg-white p-5">
              <h3 className="font-semibold text-zinc-900">Where are you coming from?</h3>
              <p className="mt-1 text-sm text-zinc-500">
                Your submitted point is stored privately for directions. Meeting maps only show an offset point.
              </p>
              <label htmlFor="response-location" className="mt-4 block text-sm font-medium text-zinc-900">Address, suburb, or landmark</label>
              <div className="mt-2 flex flex-col gap-3 sm:flex-row">
                <input id="response-location" value={query} maxLength={200} onChange={(event) => setQuery(event.target.value)} autoComplete="street-address" placeholder="e.g. Newtown, Sydney" className="min-h-11 min-w-0 flex-1 rounded-lg border border-zinc-300 px-4 py-2 text-zinc-900 placeholder:text-zinc-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500" />
                <button type="submit" disabled={busy} className="min-h-11 rounded-lg border border-zinc-300 px-5 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50 disabled:opacity-60">{busy ? "Searching…" : "Search"}</button>
              </div>
              {locations.length ? (
                <fieldset className="mt-4 space-y-2">
                  <legend className="text-sm font-medium text-zinc-700">Choose the matching location</legend>
                  {locations.map((result, index) => (
                    <label key={`${result.label}-${index}`} className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-sm ${location === result ? "border-blue-500 bg-blue-50" : "border-zinc-200"}`}>
                      <input type="radio" name="geocode-result" checked={location === result} onChange={() => setLocation(result)} />
                      <span>{result.label}</span>
                    </label>
                  ))}
                </fieldset>
              ) : null}
              {location ? <p className="mt-3 text-sm text-emerald-700">Selected: {location.label}</p> : null}
              <p className="mt-4 text-xs text-zinc-500">Search provided by Photon. Map data © OpenStreetMap contributors.</p>
            </form>
            <fieldset className="rounded-2xl border border-zinc-200 bg-white p-5">
              <legend className="px-1 font-semibold text-zinc-900">How will you travel?</legend>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {TRANSPORTS.map((option) => (
                  <button key={option.id} type="button" aria-pressed={transportMode === option.id} onClick={() => setTransportMode(option.id)} className={`min-h-11 rounded-lg border px-3 py-2 text-sm font-medium ${transportMode === option.id ? "border-blue-500 bg-blue-50 text-blue-700" : "border-zinc-200 text-zinc-700 hover:border-zinc-300"}`}><span aria-hidden="true" className="mr-1.5">{option.icon}</span>{option.label}</button>
                ))}
              </div>
            </fieldset>
          </>
        ) : null}

        {step === 2 ? (
          <>
            <section aria-labelledby="activity-heading" className="rounded-2xl border border-zinc-200 bg-white p-5">
              <h3 id="activity-heading" className="font-semibold text-zinc-900">Preferred activity</h3>
              <p className="mt-1 text-sm text-zinc-500">Choose one category, or leave it open to all.</p>
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {ACTIVITIES.map((activity) => {
                  const selected = activityCategory === activity.value;
                  return <button key={activity.value} type="button" aria-pressed={selected} onClick={() => setActivityCategory(selected ? "" : activity.value)} className={`min-h-24 rounded-xl border p-4 text-left ${selected ? "border-blue-500 bg-blue-50" : "border-zinc-200 hover:border-zinc-300"}`}><span className="text-xl text-blue-600">{activity.icon}</span><span className="mt-1 block text-sm font-semibold text-zinc-900">{activity.label}</span><span className="block text-xs text-zinc-500">{activity.detail}</span></button>;
                })}
              </div>
            </section>
            <section aria-labelledby="requirements-heading" className="rounded-2xl border border-zinc-200 bg-white p-5">
              <h3 id="requirements-heading" className="font-semibold text-zinc-900">Venue requirements</h3>
              <div className="mt-4 flex flex-wrap gap-2">
                {[
                  { label: "Wheelchair accessible", value: wheelchairAccessible, toggle: setWheelchairAccessible },
                  { label: "Open late", value: openLate, toggle: setOpenLate },
                  { label: "Free or low cost", value: budgetFriendly, toggle: setBudgetFriendly },
                ].map((item) => (
                  <button key={item.label} type="button" aria-pressed={item.value} onClick={() => item.toggle(!item.value)} className={`min-h-11 rounded-full border px-4 py-2 text-sm font-medium ${item.value ? "border-blue-500 bg-blue-50 text-blue-700" : "border-zinc-200 text-zinc-600 hover:border-zinc-300"}`}>{item.value ? "✓ " : ""}{item.label}</button>
                ))}
              </div>
            </section>
            <section aria-labelledby="travel-limit-heading" className="rounded-2xl border border-zinc-200 bg-white p-5">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h3 id="travel-limit-heading" className="font-semibold text-zinc-900">Maximum travel time</h3>
                  <p className="mt-1 text-sm text-zinc-500">How long would you comfortably travel to the venue?</p>
                </div>
                <strong className="shrink-0 text-blue-700">{maxTravel === null ? "No limit" : `${maxTravel} min`}</strong>
              </div>
              <input
                aria-label="Maximum travel time in minutes"
                type="range"
                min="10"
                max="90"
                step="5"
                value={maxTravel ?? 30}
                onChange={(event) => setMaxTravel(Number(event.currentTarget.value))}
                className="travel-range mt-5 w-full accent-blue-600"
              />
              <button
                type="button"
                aria-pressed={maxTravel === null}
                onClick={() => setMaxTravel(null)}
                className={`mt-3 min-h-10 w-full rounded-lg border px-3 text-sm font-medium ${maxTravel === null ? "border-blue-500 bg-blue-50 text-blue-700" : "border-zinc-200 text-zinc-600 hover:border-zinc-300"}`}
              >
                No limit
              </button>
            </section>
            <section className="rounded-2xl border border-blue-100 bg-blue-50 p-5 text-sm text-blue-900">
              <h3 className="font-semibold">Your response</h3>
              <p className="mt-2">{availability.length} availability blocks · {location?.label ?? "No starting location"} · {TRANSPORTS.find((mode) => mode.id === transportMode)?.label}</p>
            </section>
          </>
        ) : null}

        {error ? <p role="alert" className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p> : null}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
          <div className="flex flex-col gap-3 sm:flex-row">
            <button type="button" disabled={step === 0 || busy} onClick={() => { setError(""); setStep((current) => Math.max(0, current - 1)); }} className="min-h-11 rounded-lg border border-zinc-300 px-5 py-2.5 text-sm font-medium text-zinc-700 hover:bg-white disabled:cursor-not-allowed disabled:opacity-50">← Back</button>
            {onCancel ? <button type="button" disabled={busy} onClick={onCancel} className="min-h-11 rounded-lg px-5 py-2.5 text-sm font-medium text-zinc-600 hover:bg-zinc-100 disabled:opacity-50">Cancel editing</button> : null}
          </div>
          {step < STEPS.length - 1 ? (
            <button type="button" disabled={busy} onClick={nextStep} className="min-h-11 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-wait disabled:opacity-60">Next: {STEPS[step + 1]} →</button>
          ) : (
            <button type="button" disabled={busy || !location || !hasMeetingLengthWindow} onClick={() => void submit()} className="min-h-11 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-wait disabled:opacity-60">{busy ? "Submitting response…" : "Submit response →"}</button>
          )}
        </div>
      </div>
    </section>
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isGeocodeResponse(value: unknown): value is { results: GeocodedLocation[] } {
  return (
    isRecord(value) &&
    Array.isArray(value.results) &&
    value.results.every((result) =>
      isRecord(result) &&
      typeof result.label === "string" &&
      isRecord(result.coordinates) &&
      typeof result.coordinates.latitude === "number" &&
      typeof result.coordinates.longitude === "number",
    )
  );
}
