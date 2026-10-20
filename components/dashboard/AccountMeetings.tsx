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
  finalVenue: { name: string; startsAt: string; endsAt: string } | null;
  invited: boolean;
  responded: boolean;
  organizer: boolean;
  eligibleHosts: Array<{ participantId: string; name: string }>;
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

function formatFinalVenueTime(start: string, end: string) {
  const dateFormat = new Intl.DateTimeFormat("en-AU", {
    weekday: "long",
    day: "numeric",
    month: "short",
    timeZone: "Australia/Sydney",
  });
  const timeFormat = new Intl.DateTimeFormat("en-AU", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Australia/Sydney",
  });
  return `${dateFormat.format(new Date(start))} · ${timeFormat.format(new Date(start))}–${timeFormat.format(new Date(end))}`;
}

export function AccountMeetings() {
  const [meetings, setMeetings] = useState<AccountMeeting[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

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
      </div>
      {error ? <p role="alert" className="mb-4 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p> : null}
      {notice ? <p role="status" className="mb-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{notice}</p> : null}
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
          <article key={meeting.id} className="rounded-2xl border border-zinc-200 bg-white p-5 hover:border-blue-300">
            <Link href={`/meetings/${meeting.id}`} className="block rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-blue-500">
              <div className="flex justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-zinc-900">{meeting.title}</h3>
                  <p className="mt-1 text-sm text-zinc-500">{formatDate(meeting.availabilityStartsAt, meeting.availabilityEndsAt)}</p>
                </div>
                <span className={`h-fit rounded-full px-2.5 py-1 text-xs font-semibold ${meeting.invited ? "bg-amber-100 text-amber-800" : meeting.status === "finalized" ? "bg-emerald-100 text-emerald-800" : "bg-zinc-100 text-zinc-700"}`}>
                  {meeting.invited ? "Invited" : meeting.status === "finalized" ? "Finalised" : meeting.status.replaceAll("_", " ")}
                </span>
              </div>
              <p className="mt-4 text-sm text-blue-700">{meeting.invited ? "Complete your response →" : "Open meeting →"}</p>
              {meeting.status === "finalized" && meeting.finalVenue ? (
                <div className="mt-3 rounded-lg bg-emerald-50 px-3 py-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-emerald-800">Selected venue</p>
                  <p className="mt-1 text-sm font-medium text-emerald-950">{meeting.finalVenue.name}</p>
                  <p className="mt-0.5 text-sm text-emerald-800">
                    {formatFinalVenueTime(meeting.finalVenue.startsAt, meeting.finalVenue.endsAt)}
                  </p>
                </div>
              ) : null}
            </Link>
            {meeting.status !== "cancelled" ? (
              <MeetingActions
                meeting={meeting}
                refresh={refresh}
                setError={setError}
                setNotice={setNotice}
              />
            ) : null}
          </article>
        ))}
      </div>
    </section>
  );
}

function MeetingActions({
  meeting,
  refresh,
  setError,
  setNotice,
}: {
  meeting: AccountMeeting;
  refresh: () => Promise<void>;
  setError: (message: string) => void;
  setNotice: (message: string) => void;
}) {
  const [participantId, setParticipantId] = useState("");
  const [pending, setPending] = useState(false);
  const [actionError, setActionError] = useState("");

  async function performAction(
    path: string,
    method: "POST" | "DELETE",
    body?: { participantId: string },
    confirmation?: string,
  ) {
    if (confirmation && !window.confirm(confirmation)) return;
    setPending(true);
    setActionError("");
    setError("");
    setNotice("");
    try {
      const response = await fetch(path, {
        method,
        ...(body ? {
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        } : {}),
      });
      const payload: unknown = await response.json();
      if (
        !response.ok ||
        typeof payload !== "object" ||
        payload === null ||
        !("message" in payload) ||
        typeof payload.message !== "string"
      ) {
        const message =
          typeof payload === "object" &&
          payload !== null &&
          "error" in payload &&
          typeof payload.error === "string"
            ? payload.error
            : "The meeting action could not be completed.";
        throw new Error(message);
      }
      setNotice(payload.message);
      await refresh();
    } catch (actionFailure) {
      setActionError(
        actionFailure instanceof Error
          ? actionFailure.message
          : "The meeting action could not be completed.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mt-4 border-t border-zinc-100 pt-4">
      {actionError ? <p role="alert" className="mb-3 text-sm text-rose-700">{actionError}</p> : null}
      {meeting.organizer ? (
        <div className="space-y-3">
          {meeting.eligibleHosts.length ? (
            <form
              className="flex flex-col gap-2 sm:flex-row"
              onSubmit={(event) => {
                event.preventDefault();
                if (!participantId) return;
                void performAction(
                  `/api/meetings/${meeting.id}/host`,
                  "POST",
                  { participantId },
                  "Transfer hosting to this invitee? You will no longer be the host.",
                );
              }}
            >
              <label className="sr-only" htmlFor={`host-${meeting.id}`}>New host</label>
              <select
                id={`host-${meeting.id}`}
                value={participantId}
                onChange={(event) => setParticipantId(event.target.value)}
                required
                className="min-h-11 min-w-0 flex-1 rounded-lg border border-zinc-300 bg-white px-3 text-sm"
              >
                <option value="">Transfer host to an invited friend…</option>
                {meeting.eligibleHosts.map((host) => (
                  <option key={host.participantId} value={host.participantId}>{host.name}</option>
                ))}
              </select>
              <button
                type="submit"
                disabled={pending || !participantId}
                className="min-h-11 rounded-lg border border-zinc-300 px-4 text-sm font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
              >
                Transfer host
              </button>
            </form>
          ) : (
            <p className="text-sm text-zinc-500">Invite an account friend before transferring host.</p>
          )}
          <button
            type="button"
            disabled={pending}
            onClick={() => void performAction(
              `/api/meetings/${meeting.id}`,
              "DELETE",
              undefined,
              "Cancel and permanently delete this meeting for everyone?",
            )}
            className="min-h-10 rounded-lg px-3 text-sm font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50"
          >
            Cancel and delete meeting
          </button>
        </div>
      ) : (
        <button
          type="button"
          disabled={pending}
          onClick={() => void performAction(
            `/api/meetings/${meeting.id}/attendance`,
            "DELETE",
            undefined,
            meeting.invited
              ? "Decline this meeting invitation?"
              : "Cancel your attendance at this meeting?",
          )}
          className="min-h-10 rounded-lg px-3 text-sm font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50"
        >
          {meeting.invited ? "Decline invitation" : "Cancel attendance"}
        </button>
      )}
    </div>
  );
}
