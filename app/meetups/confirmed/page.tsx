"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { MeetupHeader } from "../_components/meetup-header";
import { Avatar, CheckIcon, ScoreRing } from "../_components/prototype-ui";
import { useMeetupFlow } from "../_state/MeetupFlowProvider";

function CalendarModal({ onClose }: { onClose: () => void }) {
  const { state } = useMeetupFlow();
  const [feedback, setFeedback] = useState("");
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const recommendation = state.recommendations.find((item) => item.id === (state.confirmedRecommendationId ?? state.selectedRecommendationId)) ?? state.recommendations[0];

  useEffect(() => {
    closeButtonRef.current?.focus();
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
      if (event.key === "Tab") {
        const dialog = closeButtonRef.current?.closest("[role='dialog']");
        const focusable = dialog?.querySelectorAll<HTMLElement>("button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])");
        if (!focusable?.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/40 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="calendar-title" className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-2xl sm:p-7">
        <div className="flex items-start justify-between gap-4"><div><p className="text-xs font-semibold tracking-wide text-blue-600">ADD TO CALENDAR</p><h2 id="calendar-title" className="mt-1 text-2xl font-semibold text-zinc-900">{state.draft.name}</h2></div><button ref={closeButtonRef} type="button" onClick={onClose} aria-label="Close calendar dialog" className="flex h-10 w-10 items-center justify-center rounded-lg text-xl text-zinc-500 hover:bg-zinc-100">×</button></div>
        <div className="mt-5 rounded-xl bg-zinc-50 p-4 text-sm"><p className="font-medium text-zinc-900">{recommendation.name}</p><p className="mt-1 text-zinc-500">{recommendation.dayLabel}, {recommendation.dateLabel}</p><p className="text-zinc-500">{recommendation.startTime} – {recommendation.endTime}</p></div>
        <div className="mt-5 grid gap-3">{["Google Calendar", "Outlook", "Apple / Download .ics"].map((provider) => <button key={provider} type="button" onClick={() => setFeedback(`${provider} event ready`)} className="flex min-h-12 items-center justify-between rounded-xl border border-zinc-200 px-4 text-left text-sm font-medium text-zinc-800 hover:border-blue-300 hover:bg-blue-50"><span>{provider}</span><span aria-hidden="true">→</span></button>)}</div>
        {feedback ? <div role="status" className="mt-5 flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700"><span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-100"><CheckIcon /></span>{feedback}</div> : null}
        <div className="mt-6 flex justify-end"><button type="button" onClick={onClose} className="rounded-lg border border-zinc-300 px-5 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50">{feedback ? "Done" : "Cancel"}</button></div>
      </section>
    </div>
  );
}

export default function ConfirmedPage() {
  const { state } = useMeetupFlow();
  const [calendarOpen, setCalendarOpen] = useState(false);
  const calendarButtonRef = useRef<HTMLButtonElement>(null);
  const recommendation = state.recommendations.find((item) => item.id === (state.confirmedRecommendationId ?? state.selectedRecommendationId)) ?? state.recommendations[0];

  function closeCalendar() {
    setCalendarOpen(false);
    requestAnimationFrame(() => calendarButtonRef.current?.focus());
  }

  return (
    <div className="min-h-screen bg-zinc-50">
      <MeetupHeader backHref="/meetups/vote" />
      <main className="mx-auto w-full max-w-3xl px-5 py-10 sm:px-8 sm:py-14">
        <div className="text-center"><span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700"><CheckIcon className="h-7 w-7" /></span><p className="mt-5 text-sm font-semibold tracking-wide text-emerald-600">MEETING CONFIRMED</p><h1 className="mt-1 text-3xl font-semibold text-zinc-900">{state.draft.name}</h1><p className="mt-2 text-zinc-500">The group has chosen a time and place that works fairly for everyone.</p></div>

        <section aria-labelledby="meeting-details" className="mt-8 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-7"><div className="flex flex-col justify-between gap-5 sm:flex-row"><div><h2 id="meeting-details" className="text-xl font-semibold text-zinc-900">{recommendation.name}</h2><p className="mt-1 text-zinc-500">{recommendation.address}</p><div className="mt-5 grid gap-3 text-sm sm:grid-cols-2"><div className="rounded-xl bg-zinc-50 p-4"><p className="text-xs font-medium tracking-wide text-zinc-400">DATE</p><p className="mt-1 font-medium text-zinc-900">{recommendation.dayLabel}, {recommendation.dateLabel}</p></div><div className="rounded-xl bg-zinc-50 p-4"><p className="text-xs font-medium tracking-wide text-zinc-400">TIME</p><p className="mt-1 font-medium text-zinc-900">{recommendation.startTime} – {recommendation.endTime}</p></div></div></div><div className="flex items-center gap-3 self-start rounded-xl border border-zinc-200 px-4 py-3"><ScoreRing score={recommendation.score} /><div><p className="text-xs text-zinc-400">MEETSCORE</p><p className="text-sm font-medium text-zinc-700">Fair for the group</p></div></div></div>
          <div className="mt-6 border-t border-zinc-100 pt-5"><p className="text-xs font-medium tracking-wide text-zinc-400">ATTENDEES</p><div className="mt-3 flex flex-wrap gap-2">{state.participants.map((participant) => <span key={participant.id} className="flex items-center gap-2 rounded-full border border-zinc-200 py-1.5 pl-1.5 pr-3 text-sm text-zinc-700"><Avatar participant={participant} size="sm" />{participant.name}</span>)}</div></div>
          <div className="mt-6 flex flex-wrap gap-2">{recommendation.tags.map((tag) => <span key={tag} className="rounded-full bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-700">{tag}</span>)}</div>
        </section>

        <div className="mt-6 grid gap-3 sm:grid-cols-2"><button ref={calendarButtonRef} type="button" onClick={() => setCalendarOpen(true)} className="min-h-12 rounded-lg border border-blue-600 bg-white px-5 text-sm font-medium text-blue-700 hover:bg-blue-50">Add to Calendar</button><Link href="/meetups/directions" className="flex min-h-12 items-center justify-center rounded-lg bg-blue-600 px-5 text-sm font-medium text-white hover:bg-blue-700">Get Directions →</Link></div>
        <Link href="/" className="mt-6 block text-center text-sm font-medium text-zinc-500 hover:text-zinc-800">Return to dashboard</Link>
      </main>
      {calendarOpen ? <CalendarModal onClose={closeCalendar} /> : null}
    </div>
  );
}
