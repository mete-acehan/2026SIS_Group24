"use client";

import Link from "next/link";
import { useState } from "react";

import { MeetupHeader } from "../_components/meetup-header";
import { CheckIcon, ScoreRing } from "../_components/prototype-ui";
import { useMeetupFlow } from "../_state/MeetupFlowProvider";
import { useMeetingSnapshot } from "../_state/useMeetingSnapshot";
import { presentRecommendation } from "@/lib/meetings/presentation";

export default function ConfirmedPage() {
  const { session } = useMeetupFlow();
  const { data, loading, error } = useMeetingSnapshot();
  const [calendarError, setCalendarError] = useState("");
  const candidate = data?.recommendations.find((item) => item.id === data.meeting.finalCandidateId);
  const recommendation = candidate && data?.meeting
    ? presentRecommendation(candidate, data.meeting, data.responses.responded)
    : null;

  function downloadCalendarEvent() {
    if (!session || !data || !candidate || !recommendation) return;
    const starts = new Date(candidate.scheduledStartsAt);
    const ends = new Date(starts.getTime() + data.meeting.durationMinutes * 60_000);
    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Convene//Meeting Planner//EN",
      "BEGIN:VEVENT",
      `UID:${session.meetingId}@convene`,
      `DTSTAMP:${toIcsDate(new Date())}`,
      `DTSTART:${toIcsDate(starts)}`,
      `DTEND:${toIcsDate(ends)}`,
      `SUMMARY:${escapeIcs(data.meeting.title)}`,
      `LOCATION:${escapeIcs(`${recommendation.name}, ${recommendation.address}`)}`,
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");
    try {
      const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `${data.meeting.title.replace(/[^a-z0-9-]+/gi, "-")}.ics`;
      link.click();
      URL.revokeObjectURL(url);
      setCalendarError("");
    } catch {
      setCalendarError("Calendar file could not be created in this browser.");
    }
  }

  return (
    <div className="min-h-screen bg-zinc-50">
      <MeetupHeader backHref="/meetups/vote" />
      <main className="mx-auto w-full max-w-3xl px-5 py-10 sm:px-8 sm:py-14">
        {loading ? <p role="status" className="text-center text-zinc-600">Loading confirmed meeting…</p> : null}
        {error ? <p role="alert" className="mb-5 rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p> : null}
        {data && recommendation && data.meeting.status === "finalized" ? (
          <>
            <div className="text-center">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700"><CheckIcon className="h-7 w-7" /></span>
              <p className="mt-5 text-sm font-semibold tracking-wide text-emerald-600">MEETING CONFIRMED</p>
              <h1 className="mt-1 text-3xl font-semibold text-zinc-900">{data.meeting.title}</h1>
              <p className="mt-2 text-zinc-500">The organiser finalised this time and place.</p>
            </div>

            <section aria-labelledby="meeting-details" className="mt-8 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-7">
              <div className="flex flex-col justify-between gap-5 sm:flex-row">
                <div>
                  <h2 id="meeting-details" className="text-xl font-semibold text-zinc-900">{recommendation.name}</h2>
                  <p className="mt-1 text-zinc-500">{recommendation.address}</p>
                  <div className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
                    <div className="rounded-xl bg-zinc-50 p-4"><p className="text-xs font-medium tracking-wide text-zinc-400">DATE</p><p className="mt-1 font-medium text-zinc-900">{recommendation.dayLabel}, {recommendation.dateLabel}</p></div>
                    <div className="rounded-xl bg-zinc-50 p-4"><p className="text-xs font-medium tracking-wide text-zinc-400">TIME</p><p className="mt-1 font-medium text-zinc-900">{recommendation.startTime} – {recommendation.endTime}</p></div>
                  </div>
                </div>
                <div className="flex items-center gap-3 self-start rounded-xl border border-zinc-200 px-4 py-3"><ScoreRing score={recommendation.score} /><div><p className="text-xs text-zinc-400">MEETSCORE</p><p className="text-sm font-medium text-zinc-700">Fair for the group</p></div></div>
              </div>
              <div className="mt-6 border-t border-zinc-100 pt-5">
                <p className="text-xs font-medium tracking-wide text-zinc-400">ATTENDEES</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {data.participants.filter((participant) => recommendation.availableParticipantIds.includes(participant.id)).map((participant) => (
                    <span key={participant.id} className="rounded-full border border-zinc-200 px-3 py-1.5 text-sm text-zinc-700">{participant.name}</span>
                  ))}
                </div>
              </div>
              <div className="mt-6 flex flex-wrap gap-2">{recommendation.tags.map((tag) => <span key={tag} className="rounded-full bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-700">{tag}</span>)}</div>
            </section>

            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <button type="button" onClick={downloadCalendarEvent} className="min-h-12 rounded-lg border border-blue-600 bg-white px-5 text-sm font-medium text-blue-700 hover:bg-blue-50">Download calendar event (.ics)</button>
              <Link href={`/meetings/${data.meeting.id}/directions`} className="flex min-h-12 items-center justify-center rounded-lg bg-blue-600 px-5 text-sm font-medium text-white hover:bg-blue-700">Get Directions →</Link>
            </div>
            {calendarError ? <p className="mt-3 text-sm text-rose-700" role="alert">{calendarError}</p> : null}
          </>
        ) : !loading && data ? (
          <section className="rounded-2xl border border-zinc-200 bg-white p-7 text-center">
            <h1 className="text-2xl font-semibold text-zinc-900">This meeting is not finalised yet</h1>
            <p className="mt-2 text-zinc-500">The organizer can select a recommendation on the voting page.</p>
            <Link href="/meetups/vote" className="mt-5 inline-flex rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white">Open group vote</Link>
          </section>
        ) : null}
      </main>
    </div>
  );
}

function toIcsDate(value: Date) {
  return value.toISOString().replaceAll("-", "").replaceAll(":", "").replace(/\.\d{3}Z$/, "Z");
}

function escapeIcs(value: string) {
  return value.replaceAll("\\", "\\\\").replaceAll(";", "\\;").replaceAll(",", "\\,").replaceAll("\n", "\\n");
}
