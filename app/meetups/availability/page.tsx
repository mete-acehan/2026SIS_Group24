"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { MeetupHeader } from "../_components/meetup-header";
import { useMeetupFlow } from "../_state/MeetupFlowProvider";

const TIMES = Array.from({ length: 13 }, (_, index) => `${String(index + 8).padStart(2, "0")}:00`);
const DAYS_PER_WEEK = 7;

function displayTime(value: string) {
  const hour = Number(value.slice(0, 2));
  if (hour === 12) return "12 PM";
  return hour > 12 ? `${hour - 12} PM` : `${hour} AM`;
}

export default function AvailabilityPage() {
  const router = useRouter();
  const { state, dispatch } = useMeetupFlow();
  const [weekStartIndex, setWeekStartIndex] = useState(0);
  const selectedCount = state.selectedAvailability.length;
  const visibleDays = state.availabilityDays.slice(weekStartIndex, weekStartIndex + DAYS_PER_WEEK);
  const canShowPreviousWeek = weekStartIndex > 0;
  const canShowNextWeek = weekStartIndex + DAYS_PER_WEEK < state.availabilityDays.length;
  const firstVisibleDay = visibleDays[0];
  const lastVisibleDay = visibleDays.at(-1);
  const visibleRange = firstVisibleDay && lastVisibleDay
    ? firstVisibleDay.id === lastVisibleDay.id
      ? firstVisibleDay.date
      : `${firstVisibleDay.date} – ${lastVisibleDay.date}`
    : "No dates available";
  const desktopGridStyle = {
    gridTemplateColumns: `5rem repeat(${visibleDays.length}, minmax(0, 1fr))`,
  };

  function toggle(dayId: string, time: string) {
    dispatch({ type: "toggle-availability", slotId: `${dayId}-${time}` });
  }

  function showPreviousWeek() {
    setWeekStartIndex((currentIndex) => Math.max(0, currentIndex - DAYS_PER_WEEK));
  }

  function showNextWeek() {
    setWeekStartIndex((currentIndex) => currentIndex + DAYS_PER_WEEK);
  }

  return (
    <div className="min-h-screen bg-zinc-50">
      <MeetupHeader backHref="/meetups/invite" flowStep={1} />
      <main className="mx-auto w-full max-w-5xl px-5 py-8 sm:px-8 sm:py-10">
        <p className="text-sm font-semibold tracking-wide text-blue-600">{state.draft.name.toUpperCase()} · ALEX CHEN</p>
        <div className="mt-1 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-3xl font-semibold text-zinc-900">When are you available?</h1>
            <p className="mt-2 text-zinc-500">Select every time you could attend. You can choose more than one option.</p>
          </div>
          <button type="button" onClick={() => dispatch({ type: "clear-availability" })} className="self-start rounded-lg px-3 py-2 text-sm font-medium text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800">Clear selections</button>
        </div>

        <nav aria-label="Availability date range" className="mt-7 flex items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white p-2 sm:px-3">
          <button type="button" onClick={showPreviousWeek} disabled={!canShowPreviousWeek} className="min-h-11 rounded-lg px-3 text-sm font-medium text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:text-zinc-300 disabled:hover:bg-transparent" aria-label="Previous week">← <span className="hidden sm:inline">Previous week</span></button>
          <p aria-live="polite" aria-atomic="true" className="text-center text-sm font-semibold text-zinc-900">{visibleRange}</p>
          <button type="button" onClick={showNextWeek} disabled={!canShowNextWeek} className="min-h-11 rounded-lg px-3 text-sm font-medium text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:text-zinc-300 disabled:hover:bg-transparent" aria-label="Next week"><span className="hidden sm:inline">Next week</span> →</button>
        </nav>

        <section aria-label="Availability time grid" className="mt-4 hidden overflow-hidden rounded-2xl border border-zinc-200 bg-white sm:block">
          <div className="grid border-b border-zinc-200 bg-zinc-50" style={desktopGridStyle}>
            <div className="p-3" />
            {visibleDays.map((day) => <div key={day.id} className="min-w-0 border-l border-zinc-200 p-3 text-center"><p className="text-sm font-semibold text-zinc-900">{day.weekday}</p><p className="text-xs text-zinc-500">{day.date}</p></div>)}
          </div>
          {TIMES.map((time) => (
            <div key={time} className="grid border-b border-zinc-100 last:border-0" style={desktopGridStyle}>
              <div className="flex items-center justify-center px-2 text-xs text-zinc-500">{displayTime(time)}</div>
              {visibleDays.map((day) => {
                const slotId = `${day.id}-${time}`;
                const selected = state.selectedAvailability.includes(slotId);
                return <button key={slotId} type="button" aria-label={`${day.weekday} ${day.date} at ${displayTime(time)}`} aria-pressed={selected} onClick={() => toggle(day.id, time)} className={`min-h-11 border-l border-zinc-100 transition-colors ${selected ? "bg-blue-600 text-white hover:bg-blue-700" : "bg-white hover:bg-blue-50"}`}><span className="sr-only">{selected ? "Available" : "Not selected"}</span></button>;
              })}
            </div>
          ))}
        </section>

        <div className="mt-6 grid gap-4 sm:hidden">
          {visibleDays.map((day) => (
            <fieldset key={day.id} className="rounded-2xl border border-zinc-200 bg-white p-4">
              <legend className="px-1 text-sm font-semibold text-zinc-900">{day.weekday}, {day.date}</legend>
              <div className="grid grid-cols-3 gap-2">
                {TIMES.map((time) => {
                  const slotId = `${day.id}-${time}`;
                  const selected = state.selectedAvailability.includes(slotId);
                  return <button key={slotId} type="button" aria-pressed={selected} onClick={() => toggle(day.id, time)} className={`min-h-11 rounded-lg border px-2 text-xs font-medium ${selected ? "border-blue-600 bg-blue-600 text-white" : "border-zinc-200 text-zinc-700"}`}>{displayTime(time)}</button>;
                })}
              </div>
            </fieldset>
          ))}
        </div>

        <div className="mt-6 rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-800"><strong>{selectedCount} time slots</strong> selected · approximately {selectedCount} hours available</div>
        <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
          <Link href="/meetups/invite" className="rounded-lg border border-zinc-300 px-5 py-2.5 text-center text-sm font-medium text-zinc-700 hover:bg-white">← Back</Link>
          <button type="button" disabled={selectedCount === 0} onClick={() => router.push("/meetups/location")} className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-zinc-300">Next: location &amp; transport →</button>
        </div>
      </main>
    </div>
  );
}
