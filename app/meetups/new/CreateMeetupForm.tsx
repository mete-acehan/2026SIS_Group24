"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import type { MeetingSession } from "@/lib/meetings/client";
import { sydneyDateTimeLocalToIso } from "@/lib/meetings/availability-client";
import type { MeetupPurpose } from "@/types/prototype";

import { useMeetupFlow } from "../_state/MeetupFlowProvider";

const PURPOSES = [
  { id: "study", label: "Group Study", icon: "📚" },
  { id: "work", label: "Assignment Work", icon: "💻" },
  { id: "presentation", label: "Presentation Practice", icon: "🎤" },
  { id: "casual", label: "Casual Meetup", icon: "☕" },
  { id: "custom", label: "Custom", icon: "✏️" },
] as const satisfies readonly { id: MeetupPurpose; label: string; icon: string }[];

const DURATIONS = [
  "30 min",
  "1 hour",
  "1.5 hours",
  "2 hours",
  "2.5 hours",
  "3 hours",
  "3.5 hours",
] as const;

const DURATION_MINUTES: Record<(typeof DURATIONS)[number], number> = {
  "30 min": 30,
  "1 hour": 60,
  "1.5 hours": 90,
  "2 hours": 120,
  "2.5 hours": 150,
  "3 hours": 180,
  "3.5 hours": 210,
};

type CreateMeetupFormProps = {
  initialEarliestStart: string;
  initialLatestEnd: string;
};

export function CreateMeetupForm({
  initialEarliestStart,
  initialLatestEnd,
}: CreateMeetupFormProps) {
  const router = useRouter();
  const { dispatch, setSession } = useMeetupFlow();
  const [name, setName] = useState("");
  const [organizerName, setOrganizerName] = useState("");
  const [invitees, setInvitees] = useState("");
  const [purpose, setPurpose] = useState<MeetupPurpose>("work");
  const [customPurpose, setCustomPurpose] = useState("");
  const [earliestStart, setEarliestStart] = useState(initialEarliestStart);
  const [latestEnd, setLatestEnd] = useState(initialLatestEnd);
  const [duration, setDuration] = useState<(typeof DURATIONS)[number]>("2 hours");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("Enter a name for your meetup.");
      return;
    }
    const trimmedOrganizerName = organizerName.trim();
    if (!trimmedOrganizerName) {
      setError("Enter your name so the group can identify your response.");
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
    if (windowMilliseconds < DURATION_MINUTES[duration] * 60_000) {
      setError("The availability window must be at least as long as the meeting.");
      return;
    }
    if (windowMilliseconds > 31 * 24 * 60 * 60_000) {
      setError("The availability window cannot be longer than 31 days.");
      return;
    }

    const draft = {
      name: trimmedName,
      purpose,
      customPurpose: purpose === "custom" ? trimmedCustomPurpose : undefined,
      earliestStart,
      latestEnd,
      durationMinutes: DURATION_MINUTES[duration],
    };
    const inviteeNames = invitees
      .split(/[\n,]/)
      .map((invitee) => invitee.trim())
      .filter(Boolean);
    if (inviteeNames.length > 29) {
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
          title: draft.name,
          purpose: draft.purpose,
          customPurpose: draft.customPurpose,
          startsAt: availabilityStartsAt,
          endsAt: new Date(Date.parse(availabilityStartsAt) + draft.durationMinutes * 60_000).toISOString(),
          availabilityStartsAt,
          availabilityEndsAt,
          durationMinutes: draft.durationMinutes,
          transportMode: "public_transport",
          maxTravelMinutes: 30,
          preferences: {},
          organizerName: trimmedOrganizerName,
          invitees: inviteeNames,
        }),
      });
      const payload: unknown = await response.json();
      if (
        !response.ok ||
        !isRecord(payload) ||
        !isRecord(payload.meeting) ||
        typeof payload.meeting.id !== "string" ||
        typeof payload.organizerToken !== "string" ||
        !Array.isArray(payload.participants)
      ) {
        throw new Error(
          isRecord(payload) && typeof payload.error === "string"
            ? payload.error
            : "The meeting could not be created.",
        );
      }

      const createdParticipants = payload.participants.filter(isCreatedParticipant);
      const converted = createdParticipants.map((participant) => ({
        id: participant.id,
        name: participant.displayName,
        organizer: participant.organizer,
        inviteToken: participant.inviteToken,
        inviteUrl: participant.inviteUrl,
      }));
      const organizerInvite = converted.find((participant) => participant.organizer);
      if (!organizerInvite || converted.length !== inviteeNames.length + 1) {
        throw new Error("The meeting was created, but its invitation details were incomplete.");
      }

      const session: MeetingSession = {
        meetingId: payload.meeting.id,
        organizerToken: payload.organizerToken,
        organizerInvite,
        invites: converted.filter((participant) => !participant.organizer),
        draft,
        selectedAvailability: [],
        locationQuery: "",
        coordinates: null,
        transportMode: "public_transport",
        preferences: {
          wheelchairAccessible: false,
          openLate: false,
          budgetFriendly: false,
          maxTravelMinutes: 30,
        },
        selectedCandidateId: "",
      };
      setSession(session);
      dispatch({ type: "save-draft", draft });
      router.push("/meetups/invite");
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "The meeting could not be created.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50">
      <header className="flex items-center justify-between border-b border-zinc-200 bg-white px-8 py-4">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white">
            <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4">
              <circle cx="6" cy="6" r="2" />
              <circle cx="18" cy="6" r="2" />
              <circle cx="6" cy="18" r="2" />
              <circle cx="18" cy="18" r="2" />
            </svg>
          </span>
          <span className="text-lg font-semibold tracking-wide text-zinc-900">
            CONVENE
          </span>
        </div>
        <div className="flex items-center gap-6">
          <Link href="/" className="text-sm text-zinc-500 hover:text-zinc-700">
            ← Back
          </Link>
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-100 text-sm font-medium text-blue-700">
            AC
          </span>
        </div>
      </header>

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
          <label htmlFor="organizer-name" className="block text-sm font-medium text-zinc-900">
            Your name
          </label>
          <input
            id="organizer-name"
            type="text"
            value={organizerName}
            onChange={(event) => setOrganizerName(event.target.value)}
            maxLength={80}
            required
            className="mt-2 w-full rounded-lg border border-zinc-300 px-4 py-2.5 text-zinc-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />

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
            <label htmlFor="invitee-names" className="block text-sm font-medium text-zinc-900">
              Invitees <span className="font-normal text-zinc-500">(optional; one name per line)</span>
            </label>
            <textarea
              id="invitee-names"
              value={invitees}
              onChange={(event) => setInvitees(event.target.value)}
              rows={3}
              placeholder={"Maya Patel\nJordan Smith"}
              className="mt-2 w-full rounded-lg border border-zinc-300 px-4 py-2.5 text-zinc-900 placeholder:text-zinc-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>

          <fieldset className="mt-8">
            <legend className="text-sm font-medium text-zinc-900">
              Date and time window
            </legend>
            <p className="mt-1 text-sm text-zinc-500">
              Members will select one-hour availability blocks within this window. Keep it to 31 days or less.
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
            <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
              {DURATIONS.map((option) => {
                const selected = option === duration;
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setDuration(option)}
                    aria-pressed={selected}
                    className={`min-h-11 rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                      selected
                        ? "border-blue-500 bg-blue-50 text-blue-700"
                        : "border-zinc-200 text-zinc-700 hover:border-zinc-300"
                    }`}
                  >
                    {option}
                  </button>
                );
              })}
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
              disabled={pending}
              className="flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-wait disabled:opacity-60"
            >
              {pending ? "Creating meeting…" : "Create & Invite Group →"}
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

function isCreatedParticipant(
  value: unknown,
): value is {
  id: string;
  displayName: string;
  organizer: boolean;
  inviteToken: string;
  inviteUrl: string;
} {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.displayName === "string" &&
    typeof value.organizer === "boolean" &&
    typeof value.inviteToken === "string" &&
    typeof value.inviteUrl === "string"
  );
}
