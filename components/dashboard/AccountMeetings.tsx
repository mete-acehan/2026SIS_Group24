"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

type AccountMeeting = {
  id: string;
  title: string;
  purpose: string;
  customPurpose: string | null;
  availabilityStartsAt: string;
  availabilityEndsAt: string;
  status: string;
  invited: boolean;
  responded: boolean;
  organizer: boolean;
};

function formatDate(start: string, end: string) {
  const format = new Intl.DateTimeFormat("en-AU", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Australia/Sydney",
  });
  const first = format.format(new Date(start));
  const last = format.format(new Date(end));
  return first === last ? first : `${first} – ${last}`;
}

export function AccountMeetings() {
  const [meetings, setMeetings] = useState<AccountMeeting[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/account/meetings", { cache: "no-store" });
      const payload: unknown = await response.json();
      if (!response.ok || typeof payload !== "object" || payload === null || !("meetings" in payload) || !Array.isArray(payload.meetings)) {
        const message = typeof payload === "object" && payload !== null && "error" in payload && typeof payload.error === "string"
          ? payload.error
          : "Your meetings could not be loaded.";
        throw new Error(message);
      }
      setMeetings(payload.meetings as AccountMeeting[]);
      setError("");
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Your meetings could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const initialLoad = window.setTimeout(() => void refresh(), 0);
    const timer = window.setInterval(() => void refresh(), 15_000);
    return () => {
      window.clearTimeout(initialLoad);
      window.clearInterval(timer);
    };
  }, [refresh]);

  const notifications = meetings.filter((meeting) => meeting.invited);

  return (
    <section aria-labelledby="meetings-heading" className="mt-10">
      <div className="mb-4 flex items-center justify-between">
        <h2 id="meetings-heading" className="text-xl font-semibold">Your meetings</h2>
        <Link href="/meetups/new" className="text-sm font-semibold text-blue-700 underline">Create meetup</Link>
      </div>
      {error ? <p role="alert" className="mb-4 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p> : null}
      {loading ? <p role="status" className="rounded-xl border border-zinc-200 bg-white p-5 text-sm text-zinc-600">Loading meetings…</p> : null}
      {notifications.length ? (
        <section aria-label="Meeting invitations" className="mb-5 rounded-2xl border border-blue-200 bg-blue-50 p-5">
          <h3 className="font-semibold text-blue-950">Invitations for you ({notifications.length})</h3>
          <ul className="mt-3 space-y-2">
            {notifications.map((meeting) => (
              <li key={meeting.id}>
                <Link href={`/meetings/${meeting.id}`} className="flex items-center justify-between gap-4 rounded-lg bg-white p-3 text-sm hover:bg-blue-100">
                  <span><strong>{meeting.title}</strong> · {formatDate(meeting.availabilityStartsAt, meeting.availabilityEndsAt)}</span>
                  <span className="shrink-0 font-semibold text-blue-700">Respond →</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {!loading && meetings.length === 0 ? (
        <div className="rounded-2xl border border-zinc-200 bg-white p-6">
          <p className="text-zinc-700">You have no meetings yet.</p>
          <p className="mt-1 text-sm text-zinc-500">Meetings created by you or invitations from friends will appear here.</p>
        </div>
      ) : null}
      <div className="grid gap-3 md:grid-cols-2">
        {meetings.map((meeting) => (
          <Link key={meeting.id} href={`/meetings/${meeting.id}`} className="rounded-2xl border border-zinc-200 bg-white p-5 hover:border-blue-300">
            <div className="flex justify-between gap-3">
              <div>
                <h3 className="font-semibold text-zinc-900">{meeting.title}</h3>
                <p className="mt-1 text-sm text-zinc-500">{formatDate(meeting.availabilityStartsAt, meeting.availabilityEndsAt)}</p>
              </div>
              <span className={`h-fit rounded-full px-2.5 py-1 text-xs font-semibold ${meeting.invited ? "bg-amber-100 text-amber-800" : meeting.status === "finalized" ? "bg-emerald-100 text-emerald-800" : "bg-zinc-100 text-zinc-700"}`}>
                {meeting.invited ? "Invited" : meeting.status.replaceAll("_", " ")}
              </span>
            </div>
            <p className="mt-4 text-sm text-blue-700">{meeting.invited ? "Complete your response →" : "Open meeting →"}</p>
          </Link>
        ))}
      </div>
    </section>
  );
}
