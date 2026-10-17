"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { AppHeader } from "@/components/dashboard/AppHeader";
import { sydneyDateTimeLocalToIso } from "@/lib/meetings/availability-client";
import type { MeetupPurpose } from "@/types/prototype";

const PURPOSES = [
  { id: "study", label: "Group Study", icon: "📚" },
  { id: "work", label: "Assignment Work", icon: "💻" },
  { id: "presentation", label: "Presentation Practise", icon: "🎤" },
  { id: "casual", label: "Casual Meetup", icon: "☕" },
  { id: "custom", label: "Custom", icon: "✏️" },
] as const satisfies readonly { id: MeetupPurpose; label: string; icon: string }[];

type CreateMeetupFormProps = {
  initialEarliestStart: string;
  initialLatestEnd: string;
};

export function CreateMeetupForm({
  initialEarliestStart,
  initialLatestEnd,
}: CreateMeetupFormProps) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [username, setUsername] = useState("Account");
  const [friends, setFriends] = useState<{ userId: string; username: string }[]>([]);
  const [inviteeUserIds, setInviteeUserIds] = useState<string[]>([]);
  const [friendsLoading, setFriendsLoading] = useState(true);
  const [purpose, setPurpose] = useState<MeetupPurpose>("work");
  const [customPurpose, setCustomPurpose] = useState("");
  const [earliestStart, setEarliestStart] = useState(initialEarliestStart);
  const [latestEnd, setLatestEnd] = useState(initialLatestEnd);
  const [durationMinutes, setDurationMinutes] = useState(120);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let active = true;
    void fetch("/api/account/profile", { cache: "no-store" })
      .then(async (response) => {
        const payload: unknown = await response.json();
        if (!response.ok || !isRecord(payload) || !isRecord(payload.profile) || typeof payload.profile.username !== "string") {
          throw new Error(
            isRecord(payload) && typeof payload.error === "string"
              ? payload.error
              : "Your account profile could not be loaded.",
          );
        }
        if (active) setUsername(payload.profile.username);
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Your account profile could not be loaded.");
      });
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
        const loadedFriends = payload.friends.flatMap((friend) =>
          isRecord(friend) && typeof friend.userId === "string" && typeof friend.username === "string"
            ? [{ userId: friend.userId, username: friend.username }]
            : [],
        );
        if (active) setFriends(loadedFriends);
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Your friends could not be loaded.");
      })
      .finally(() => {
        if (active) setFriendsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("Enter a name for your meetup.");
      return;
    }
    const trimmedCustomPurpose = customPurpose.trim();
    if (purpose === "custom" && !trimmedCustomPurpose) {
      setError("Enter a custom purpose for your meetup.");
      return;
    }
    let availabilityStartsAt: string;
    let availabilityEndsAt: string;
    try {
      availabilityStartsAt = sydneyDateTimeLocalToIso(earliestStart);
      availabilityEndsAt = sydneyDateTimeLocalToIso(latestEnd);
    } catch (dateError) {
      setError(dateError instanceof Error ? dateError.message : "Choose valid Australia/Sydney meeting dates.");
      return;
    }
    const windowMilliseconds = Date.parse(availabilityEndsAt) - Date.parse(availabilityStartsAt);
    if (windowMilliseconds <= 0) {
      setError("The latest end time must be after the earliest start time.");
      return;
    }
    if (windowMilliseconds < durationMinutes * 60_000) {
      setError("The availability window must be at least as long as the meeting.");
      return;
    }
    if (windowMilliseconds > 31 * 24 * 60 * 60_000) {
      setError("The availability window cannot be longer than 31 days.");
      return;
    }

    if (friendsLoading) {
      setError("Wait for your friends list to finish loading.");
      return;
    }
    if (inviteeUserIds.length < 1) {
      setError("Select at least one friend to invite.");
      return;
    }
    if (inviteeUserIds.length > 29) {
      setError("A meeting can include up to 29 invitees plus you.");
      return;
    }

    setError("");
    setPending(true);
    try {
      const response = await fetch("/api/meetings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: trimmedName,
          purpose,
          customPurpose: purpose === "custom" ? trimmedCustomPurpose : undefined,
          startsAt: availabilityStartsAt,
          endsAt: new Date(Date.parse(availabilityStartsAt) + durationMinutes * 60_000).toISOString(),
          availabilityStartsAt,
          availabilityEndsAt,
          durationMinutes,
          transportMode: "public_transport",
          maxTravelMinutes: null,
          preferences: {},
          inviteeUserIds,
        }),
      });
      const payload: unknown = await response.json();
      if (
        !response.ok ||
        !isRecord(payload) ||
        !isRecord(payload.meeting) ||
        typeof payload.meeting.id !== "string"
      ) {
        throw new Error(
          isRecord(payload) && typeof payload.error === "string"
            ? payload.error
            : "The meeting could not be created.",
        );
      }

      router.push(`/meetings/${encodeURIComponent(payload.meeting.id)}`);
      router.refresh();
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "The meeting could not be created.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50">
      <AppHeader currentUser={{
        firstName: username,
        fullName: username,
        initials: username.slice(0, 2).toUpperCase(),
      }} />

      <main className="mx-auto w-full max-w-2xl flex-1 px-8 py-12">
        <h1 className="text-3xl font-semibold text-zinc-900">Create a meetup</h1>
        <p className="mt-2 text-zinc-500">
          Set up your meetup and invite members to share their availability and
          preferences.
        </p>

        <form
          onSubmit={handleSubmit}
          className="mt-8 rounded-2xl border border-zinc-200 bg-white p-8"
        >
          <label htmlFor="meetup-name" className="block text-sm font-medium text-zinc-900">
            Meetup name
          </label>
          <input
            id="meetup-name"
            type="text"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              if (error) setError("");
            }}
            placeholder="e.g. Meetup for SIS project"
            required
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "meetup-form-error" : undefined}
            className="mt-2 w-full rounded-lg border border-zinc-300 px-4 py-2.5 text-zinc-900 placeholder:text-zinc-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />

          <fieldset className="mt-8">
            <legend className="text-sm font-medium text-zinc-900">Meeting purpose</legend>
            <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {PURPOSES.map((option) => {
                const selected = option.id === purpose;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setPurpose(option.id)}
                    aria-pressed={selected}
                    className={`flex min-h-20 flex-col items-center justify-center gap-2 rounded-xl border px-3 py-4 text-center text-sm transition-colors ${
                      selected
                        ? "border-blue-500 bg-blue-50 text-blue-700"
                        : "border-zinc-200 text-zinc-700 hover:border-zinc-300"
                    }`}
                  >
                    <span className="text-xl">{option.icon}</span>
                    {option.label}
                  </button>
                );
              })}
            </div>
            {purpose === "custom" ? (
              <div className="mt-3">
                <label htmlFor="custom-purpose" className="block text-sm text-zinc-600">
                  Custom purpose
                </label>
                <input
                  id="custom-purpose"
                  type="text"
                  value={customPurpose}
                  onChange={(event) => {
                    setCustomPurpose(event.target.value);
                    if (error) setError("");
                  }}
                  placeholder="e.g. Project planning workshop"
                  aria-invalid={error === "Enter a custom purpose for your meetup."}
                  aria-describedby={error === "Enter a custom purpose for your meetup." ? "meetup-form-error" : undefined}
                  className="mt-2 w-full rounded-lg border border-zinc-300 px-4 py-2.5 text-zinc-900 placeholder:text-zinc-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
            ) : null}
          </fieldset>

          <div className="mt-8">
            <p className="block text-sm font-medium text-zinc-900">Invite friends <span className="font-normal text-zinc-500">(required)</span></p>
            <p className="mt-1 text-sm text-zinc-500">Select at least one friend. Selected friends will see an invitation on their dashboard.</p>
            <details className="group mt-2 rounded-lg border border-zinc-200">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between px-3 text-sm font-medium text-zinc-800">
                <span>{inviteeUserIds.length ? `${inviteeUserIds.length} friend${inviteeUserIds.length === 1 ? "" : "s"} selected` : "Choose friends"}</span>
                <span aria-hidden="true" className="text-zinc-500 group-open:rotate-180">⌄</span>
              </summary>
              <div className="max-h-56 overflow-y-auto border-t border-zinc-200 p-2">
                {friendsLoading ? <p role="status" className="p-2 text-sm text-zinc-500">Loading friends…</p> : null}
                {!friendsLoading && friends.length === 0 ? (
                  <p className="p-2 text-sm text-zinc-500"><Link href="/friends" className="text-blue-700 underline">Add friends</Link> before creating a group invitation.</p>
                ) : null}
                {friends.map((friend) => (
                  <label key={friend.userId} className="flex cursor-pointer items-center gap-3 rounded-md px-2 py-2 text-sm hover:bg-zinc-50">
                    <input
                      type="checkbox"
                      checked={inviteeUserIds.includes(friend.userId)}
                      onChange={(event) => setInviteeUserIds((current) =>
                        event.target.checked
                          ? [...current, friend.userId]
                          : current.filter((id) => id !== friend.userId),
                      )}
                    />
                    @{friend.username}
                  </label>
                ))}
              </div>
            </details>
          </div>

          <fieldset className="mt-8">
            <legend className="text-sm font-medium text-zinc-900">
              Date and time window
            </legend>
            <p className="mt-1 text-sm text-zinc-500">
              Members will select 30-minute availability blocks within this window. Keep it to 31 days or less.
            </p>
            <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="earliest-start" className="block text-sm text-zinc-600">
                  Earliest possible start
                </label>
                <input
                  id="earliest-start"
                  type="datetime-local"
                  value={earliestStart}
                  min={initialEarliestStart}
                  onChange={(event) => setEarliestStart(event.target.value)}
                  className="mt-2 w-full rounded-lg border border-zinc-300 px-4 py-2.5 text-zinc-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
              <div>
                <label htmlFor="latest-end" className="block text-sm text-zinc-600">
                  Latest possible end
                </label>
                <input
                  id="latest-end"
                  type="datetime-local"
                  value={latestEnd}
                  min={earliestStart}
                  onChange={(event) => setLatestEnd(event.target.value)}
                  className="mt-2 w-full rounded-lg border border-zinc-300 px-4 py-2.5 text-zinc-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
            </div>
          </fieldset>

          <fieldset className="mt-8">
            <legend className="text-sm font-medium text-zinc-900">
              Expected duration
            </legend>
            <div className="mt-3 flex items-center justify-between gap-4">
              <label htmlFor="meeting-duration" className="text-sm text-zinc-600">
                Choose how long the meetup is expected to run
              </label>
              <strong className="shrink-0 text-blue-700">
                {durationMinutes < 60
                  ? `${durationMinutes} min`
                  : `${Math.floor(durationMinutes / 60)}${durationMinutes % 60 ? ".5" : ""} ${durationMinutes === 60 ? "hour" : "hours"}`}
              </strong>
            </div>
            <input
              id="meeting-duration"
              aria-label="Expected meeting duration in minutes"
              type="range"
              min="30"
              max="210"
              step="30"
              value={durationMinutes}
              onChange={(event) => setDurationMinutes(Number(event.currentTarget.value))}
              className="travel-range mt-5 w-full accent-blue-600"
            />
            <div className="mt-1 flex justify-between text-xs text-zinc-500">
              <span>30 min</span>
              <span>3.5 hours</span>
            </div>
          </fieldset>

          {error ? (
            <p id="meetup-form-error" role="alert" className="mt-6 rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {error}
            </p>
          ) : null}

          <div className="mt-10 flex flex-col-reverse items-stretch justify-between gap-3 sm:flex-row sm:items-center">
            <Link
              href="/"
              className="rounded-lg px-3 py-2.5 text-center text-sm font-medium text-zinc-500 hover:text-zinc-700"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={pending || friendsLoading || inviteeUserIds.length === 0}
              className="flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-wait disabled:opacity-60"
            >
              {pending ? "Creating meeting…" : "Create meeting →"}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
