"use client";

import { useEffect, useMemo, useState } from "react";
import {
  isoToSydneyDateTimeLocal,
  sydneyDateTimeLocalToIso,
} from "../../../lib/meetings/availability-client";
import type { MeetingData } from "../../../lib/meetings/client";

type Props = {
  meeting: MeetingData["meeting"];
  existingInviteeIds: string[];
  onSaved: () => void;
  onCancel: () => void;
};

type Friend = { userId: string; username: string };

const PURPOSES = [
  { id: "study", label: "Group study" },
  { id: "work", label: "Assignment work" },
  { id: "presentation", label: "Presentation practise" },
  { id: "casual", label: "Casual meetup" },
  { id: "custom", label: "Custom" },
] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isPurpose(value: string): value is (typeof PURPOSES)[number]["id"] {
  return PURPOSES.some((purpose) => purpose.id === value);
}

function durationLabel(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return `${hours}${minutes % 60 ? ".5" : ""} ${hours === 1 && minutes === 60 ? "hour" : "hours"}`;
}

export function MeetingEditForm({
  meeting,
  existingInviteeIds,
  onSaved,
  onCancel,
}: Props) {
  const [title, setTitle] = useState(meeting.title);
  const [purpose, setPurpose] = useState(isPurpose(meeting.purpose) ? meeting.purpose : "work");
  const [customPurpose, setCustomPurpose] = useState(meeting.customPurpose ?? "");
  const [availabilityStartsAt, setAvailabilityStartsAt] = useState(() =>
    isoToSydneyDateTimeLocal(meeting.availabilityStartsAt),
  );
  const [availabilityEndsAt, setAvailabilityEndsAt] = useState(() =>
    isoToSydneyDateTimeLocal(meeting.availabilityEndsAt),
  );
  const [durationMinutes, setDurationMinutes] = useState(meeting.durationMinutes);
  const [friends, setFriends] = useState<Friend[]>([]);
  const [selectedFriendIds, setSelectedFriendIds] = useState<string[]>([]);
  const [loadingFriends, setLoadingFriends] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const existingIds = useMemo(() => new Set(existingInviteeIds), [existingInviteeIds]);

  useEffect(() => {
    let active = true;
    void fetch("/api/friends", { cache: "no-store" })
      .then(async (response) => {
        const payload: unknown = await response.json();
        if (!response.ok || !isRecord(payload) || !Array.isArray(payload.friends)) {
          throw new Error(
            isRecord(payload) && typeof payload.error === "string"
              ? payload.error
              : "Your friends could not be loaded.",
          );
        }
        const results = payload.friends.flatMap((friend) =>
          isRecord(friend) &&
          typeof friend.userId === "string" &&
          typeof friend.username === "string"
            ? [{ userId: friend.userId, username: friend.username }]
            : [],
        );
        if (active) setFriends(results);
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : "Your friends could not be loaded.");
        }
      })
      .finally(() => {
        if (active) setLoadingFriends(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const availableFriends = friends.filter((friend) => !existingIds.has(friend.userId));

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    let startsAt: string;
    let endsAt: string;
    try {
      startsAt = sydneyDateTimeLocalToIso(availabilityStartsAt);
      endsAt = sydneyDateTimeLocalToIso(availabilityEndsAt);
    } catch (dateError) {
      setError(dateError instanceof Error ? dateError.message : "Choose valid Australia/Sydney dates.");
      return;
    }
    if (Date.parse(endsAt) - Date.parse(startsAt) < durationMinutes * 60_000) {
      setError("The availability window must be at least as long as the meeting.");
      return;
    }

    setPending(true);
    setError("");
    try {
      const response = await fetch(`/api/meetings/${encodeURIComponent(meeting.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          purpose,
          customPurpose: purpose === "custom" ? customPurpose : null,
          availabilityStartsAt: startsAt,
          availabilityEndsAt: endsAt,
          durationMinutes,
          inviteeUserIds: selectedFriendIds,
        }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        throw new Error(
          isRecord(payload) && typeof payload.error === "string"
            ? payload.error
            : "Meeting details could not be saved.",
        );
      }
      onSaved();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Meeting details could not be saved.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)} className="mt-4 space-y-5 border-t border-zinc-200 pt-5">
      <div>
        <label htmlFor="edit-meeting-title" className="block text-sm font-medium text-zinc-900">
          Meeting name
        </label>
        <input
          id="edit-meeting-title"
          required
          maxLength={120}
          value={title}
          onChange={(event) => setTitle(event.currentTarget.value)}
          className="mt-2 w-full rounded-lg border border-zinc-300 px-4 py-2.5 text-zinc-900"
        />
      </div>

      <div>
        <label htmlFor="edit-meeting-purpose" className="block text-sm font-medium text-zinc-900">
          Purpose
        </label>
        <select
          id="edit-meeting-purpose"
          value={purpose}
          onChange={(event) => {
            const value = event.currentTarget.value;
            if (isPurpose(value)) setPurpose(value);
          }}
          className="mt-2 w-full rounded-lg border border-zinc-300 bg-white px-4 py-2.5 text-zinc-900"
        >
          {PURPOSES.map((option) => (
            <option key={option.id} value={option.id}>{option.label}</option>
          ))}
        </select>
      </div>

      {purpose === "custom" ? (
        <div>
          <label htmlFor="edit-custom-purpose" className="block text-sm font-medium text-zinc-900">
            Custom purpose
          </label>
          <input
            id="edit-custom-purpose"
            required
            maxLength={80}
            value={customPurpose}
            onChange={(event) => setCustomPurpose(event.currentTarget.value)}
            className="mt-2 w-full rounded-lg border border-zinc-300 px-4 py-2.5 text-zinc-900"
          />
        </div>
      ) : null}

      <fieldset>
        <legend className="text-sm font-medium text-zinc-900">Availability window</legend>
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          <label className="text-sm text-zinc-600">
            Earliest possible start
            <input
              type="datetime-local"
              required
              value={availabilityStartsAt}
              onChange={(event) => setAvailabilityStartsAt(event.currentTarget.value)}
              className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2.5 text-zinc-900"
            />
          </label>
          <label className="text-sm text-zinc-600">
            Latest possible end
            <input
              type="datetime-local"
              required
              min={availabilityStartsAt}
              value={availabilityEndsAt}
              onChange={(event) => setAvailabilityEndsAt(event.currentTarget.value)}
              className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2.5 text-zinc-900"
            />
          </label>
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-sm font-medium text-zinc-900">Expected duration</legend>
        <div className="mt-2 flex items-center justify-between gap-4">
          <label htmlFor="edit-meeting-duration" className="text-sm text-zinc-600">
            Meeting length
          </label>
          <strong className="text-blue-700">{durationLabel(durationMinutes)}</strong>
        </div>
        <input
          id="edit-meeting-duration"
          type="range"
          min="30"
          max="210"
          step="30"
          value={durationMinutes}
          onChange={(event) => setDurationMinutes(Number(event.currentTarget.value))}
          className="travel-range mt-3 w-full accent-blue-600"
        />
      </fieldset>

      <fieldset>
        <legend className="text-sm font-medium text-zinc-900">Invite additional friends</legend>
        <p className="mt-1 text-sm text-zinc-500">
          Existing participants and their responses will be kept. Newly invited friends can respond from their dashboard.
        </p>
        <div className="mt-2 max-h-48 overflow-y-auto rounded-lg border border-zinc-200 p-2">
          {loadingFriends ? <p role="status" className="p-2 text-sm text-zinc-500">Loading friends…</p> : null}
          {!loadingFriends && availableFriends.length === 0 ? (
            <p className="p-2 text-sm text-zinc-500">There are no additional friends available to invite.</p>
          ) : null}
          {availableFriends.map((friend) => (
            <label key={friend.userId} className="flex cursor-pointer items-center gap-3 rounded-md px-2 py-2 text-sm hover:bg-zinc-50">
              <input
                type="checkbox"
                checked={selectedFriendIds.includes(friend.userId)}
                onChange={(event) => {
                  const checked = event.currentTarget.checked;
                  setSelectedFriendIds((current) =>
                    checked
                      ? [...current, friend.userId]
                      : current.filter((id) => id !== friend.userId),
                  );
                }}
              />
              @{friend.username}
            </label>
          ))}
        </div>
      </fieldset>

      {error ? <p role="alert" className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p> : null}
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <button
          type="button"
          disabled={pending}
          onClick={onCancel}
          className="min-h-11 rounded-lg border border-zinc-300 px-4 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={pending || loadingFriends}
          className="min-h-11 rounded-lg bg-blue-600 px-4 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
        >
          {pending ? "Saving changes…" : "Save meeting changes"}
        </button>
      </div>
    </form>
  );
}
