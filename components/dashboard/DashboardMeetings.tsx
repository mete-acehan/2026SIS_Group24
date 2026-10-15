"use client";
 
import Link from "next/link";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
 
import type { MeetingData } from "@/lib/meetings/client";
import {
  createMockWithdrawalUpdate,
  type MockWithdrawalUpdate,
} from "@/lib/meetings/mock-withdrawal-update";
import { useMeetupFlow } from "@/app/meetups/_state/MeetupFlowProvider";
import { useMeetingSnapshot } from "@/app/meetups/_state/useMeetingSnapshot";
import { SummaryCard } from "./SummaryCard";
 
const WithdrawalUpdateMap = dynamic(
  () => import("./WithdrawalUpdateMap").then((module) => module.WithdrawalUpdateMap),
  { ssr: false },
);

const PURPOSE_LABELS: Record<string, string> = {
  study: "Group Study",
  work: "Assignment Work",
  presentation: "Presentation Practice",
  casual: "Casual Meetup",
  custom: "Custom Meetup",
};
 
const STATUS_LABELS: Record<MeetingData["meeting"]["status"], string> = {
  collecting_responses: "Collecting responses",
  recommendations_ready: "Recommendations ready",
  voting: "Voting",
  finalized: "Confirmed",
  cancelled: "Cancelled",
};
 
function formatDateRange(start: string, end: string): string {
  const formatter = new Intl.DateTimeFormat("en-AU", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Australia/Sydney",
  });
  const firstDate = formatter.format(new Date(start));
  const lastDate = formatter.format(new Date(end));
  return firstDate === lastDate ? firstDate : `${firstDate} – ${lastDate}`;
}
 
export function DashboardMeetings() {
  const { session, sessionReady } = useMeetupFlow();
  const { data, loading, error, refresh } = useMeetingSnapshot();
  const [withdrawalDialogOpen, setWithdrawalDialogOpen] = useState(false);
  const [withdrawalPending, setWithdrawalPending] = useState(false);
  const [withdrawalError, setWithdrawalError] = useState("");
  const [locallyWithdrawnMeetingId, setLocallyWithdrawnMeetingId] = useState<string | null>(null);
  const [mockWithdrawalUpdate, setMockWithdrawalUpdate] =
    useState<MockWithdrawalUpdate | null>(null);
  const withdrawalDialogRef = useRef<HTMLDialogElement>(null);
  const withdrawalButtonRef = useRef<HTMLButtonElement>(null);
 
  useEffect(() => {
    const dialog = withdrawalDialogRef.current;
    if (!dialog) return;
 
    if (withdrawalDialogOpen && !dialog.open) {
      dialog.showModal();
    } else if (!withdrawalDialogOpen && dialog.open) {
      dialog.close();
    }
  }, [withdrawalDialogOpen]);
 
  const activeMeetups =
    data &&
    data.meeting.status !== "finalized" &&
    data.meeting.status !== "cancelled"
      ? 1
      : 0;
  const awaitingResponses = data?.responses.waiting ?? 0;
  const confirmedMeetups = data?.meeting.status === "finalized" ? 1 : 0;
  const meeting = data?.meeting;
  const purpose = meeting
    ? meeting.purpose === "custom"
      ? meeting.customPurpose || PURPOSE_LABELS.custom
      : PURPOSE_LABELS[meeting.purpose] ?? meeting.purpose
    : "";
  const responded = data?.responses.responded ?? 0;
  const participantCount = data?.responses.total ?? 0;
  const canWithdrawMeeting =
    meeting?.status === "finalized" && meeting.finalCandidateId !== null;
  const withdrawalUpdate =
    mockWithdrawalUpdate?.meetingId === meeting?.id ? mockWithdrawalUpdate : null;
 
  async function submitMeetingWithdrawal(): Promise<void> {
    // TODO: Connect to backend meeting-withdrawal endpoint.
    return;
  }
 
  async function confirmMeetingWithdrawal() {
    if (!meeting || !data) return;
 
    setWithdrawalPending(true);
    setWithdrawalError("");
    try {
      await submitMeetingWithdrawal();
      const withdrawingParticipant = data.participants.find(
        (participant) => participant.organizer,
      );
      if (!withdrawingParticipant) {
        throw new Error("The meeting organizer could not be found.");
      }
      // TODO: Replace mock withdrawal state with backend meeting updates.
      setMockWithdrawalUpdate(
        createMockWithdrawalUpdate(data, withdrawingParticipant.id),
      );
      setLocallyWithdrawnMeetingId(meeting.id);
      setWithdrawalDialogOpen(false);
    } catch (withdrawalFailure) {
      setWithdrawalError(
        withdrawalFailure instanceof Error
          ? withdrawalFailure.message
          : "Your withdrawal could not be completed.",
      );
    } finally {
      setWithdrawalPending(false);
    }
  }
 
  return (
    <>
      <section aria-labelledby="summary-heading" className="mt-12">
        <h2 id="summary-heading" className="sr-only">
          Meetup summary
        </h2>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          <SummaryCard value={activeMeetups} label="Active meetups" supportingText="Current meeting" />
          <SummaryCard value={awaitingResponses} label="Awaiting responses" supportingText="Across your meeting" />
          <SummaryCard value={confirmedMeetups} label="Meetups confirmed" supportingText="All time in this tab" />
        </div>
      </section>
 
      <section aria-labelledby="upcoming-heading" className="mt-12">
        <div className="mb-5 flex items-baseline justify-between gap-4">
          <h2 id="upcoming-heading" tabIndex={-1} className="text-lg font-semibold">
            Upcoming meetups
          </h2>
          <p className="text-sm font-medium text-subtle">
            {activeMeetups} active
          </p>
        </div>
 
        {error ? (
          <p role="alert" className="mb-4 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </p>
        ) : null}
 
        {withdrawalUpdate ? (
          <section
            aria-label="Mock update for remaining members"
            className="mb-5 rounded-2xl border border-app-border bg-surface p-5"
          >
            {withdrawalUpdate.cancelled ? (
              <>
                <p role="status" className="font-semibold text-zinc-900">
                  Only you are left. This meetup has been cancelled.
                </p>
                <div
                  aria-label="Map showing the one remaining member; no midpoint or venue recommendations were generated"
                  className="relative mt-4 min-h-64 overflow-hidden rounded-xl border border-app-border bg-app-background"
                >
                  <WithdrawalUpdateMap update={withdrawalUpdate} />
                </div>
                <p className="mt-3 text-sm text-muted">
                  No midpoint or venue recommendations were generated.
                </p>
              </>
            ) : (
              <>
                <p role="status" className="rounded-xl bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
                  {withdrawalUpdate.withdrawnMemberName} can’t make it anymore. The meeting point and venues have been updated.
                </p>
                <h3 className="mt-5 font-semibold">Mock meeting updates</h3>
                <p className="mt-1 text-sm text-muted">
                  Recalculated midpoint and venue recommendations for{" "}
                  {withdrawalUpdate.remainingMembers.length} remaining members.
                </p>
                <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(15rem,1fr)]">
                  <div
                    aria-label="Map showing remaining members, mocked midpoint, and mocked venue recommendations"
                    className="relative min-h-72 overflow-hidden rounded-xl border border-app-border bg-app-background"
                  >
                    <WithdrawalUpdateMap update={withdrawalUpdate} />
                  </div>
                  <div>
                    <p className="text-sm font-semibold">Updated venue recommendations</p>
                    <ul className="mt-2 space-y-2 text-sm text-muted">
                      {withdrawalUpdate.venueRecommendations.map((venue) => (
                        <li key={venue.id}>{venue.name}</li>
                      ))}
                    </ul>
                    <p className="mt-4 text-sm text-muted">
                      Mock midpoint: {withdrawalUpdate.midpoint?.latitude.toFixed(4)},{" "}
                      {withdrawalUpdate.midpoint?.longitude.toFixed(4)}
                    </p>
                  </div>
                </div>
              </>
            )}
          </section>
        ) : null}
 
        {!sessionReady || (loading && !data) ? (
          <p role="status" className="rounded-2xl border border-app-border bg-surface p-6 text-sm text-muted">
            Loading your meeting…
          </p>
        ) : session && !data ? (
          <div className="rounded-2xl border border-app-border bg-surface p-6">
            <p className="text-sm text-muted">The current meeting could not be loaded.</p>
            <button
              type="button"
              onClick={() => void refresh()}
              className="mt-3 text-sm font-semibold text-primary underline"
            >
              Try again
            </button>
          </div>
        ) : meeting && session && locallyWithdrawnMeetingId !== meeting.id ? (
          <article className="rounded-2xl border border-app-border bg-surface p-6 transition-colors hover:border-primary-border hover:bg-white">
            <Link
              href={session.organizerInvite.inviteUrl}
              className="block focus-visible:outline-3 focus-visible:outline-primary/25"
            >
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                <div>
                  <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                    {purpose}
                  </span>
                  <h3 className="mt-4 text-xl font-semibold tracking-[-0.02em]">
                    {meeting.title}
                  </h3>
                  <p className="mt-1 text-base font-medium text-muted">
                    {formatDateRange(meeting.availabilityStartsAt, meeting.availabilityEndsAt)}
                  </p>
                </div>
                <span className="w-fit rounded-full bg-zinc-100 px-3 py-1 text-xs font-semibold text-zinc-700">
                  {STATUS_LABELS[meeting.status]}
                </span>
              </div>
              <div className="mt-7 flex items-end justify-between gap-4">
                <div className="flex -space-x-2" aria-label={`${participantCount} participants`}>
                  {data.participants.slice(0, 5).map((participant, index) => (
                    <span
                      key={participant.id}
                      title={participant.name}
                      className={`grid size-9 place-items-center rounded-full border-2 border-white text-xs font-semibold text-blue-800 ${
                        ["bg-blue-100", "bg-indigo-100", "bg-rose-100", "bg-emerald-100", "bg-amber-100"][index]
                      }`}
                    >
                      {participant.name.slice(0, 1).toUpperCase()}
                    </span>
                  ))}
                </div>
                <p className="text-right">
                  <span className="block text-base font-semibold tabular-nums text-[#33415b]">
                    {responded}/{participantCount}
                  </span>
                  <span className="block text-sm font-medium text-subtle">
                    responded · open meeting →
                  </span>
                </p>
              </div>
              <progress
                className="response-progress mt-5"
                value={responded}
                max={participantCount}
                aria-label={`${responded} of ${participantCount} participants responded to ${meeting.title}`}
              />
            </Link>
            {canWithdrawMeeting ? (
              <button
                ref={withdrawalButtonRef}
                type="button"
                onClick={() => {
                  setWithdrawalError("");
                  setWithdrawalDialogOpen(true);
                }}
                className="mt-5 min-h-11 w-full rounded-lg border border-rose-300 bg-white px-4 py-2.5 text-sm font-medium text-rose-700 transition-colors hover:bg-rose-50 focus-visible:outline-3 focus-visible:outline-rose-200"
              >
                Can’t make it anymore
              </button>
            ) : null}
          </article>
        ) : meeting && session ? null : (
          <div className="rounded-2xl border border-app-border bg-surface p-6">
            <h3 className="font-semibold">No meeting in this tab yet</h3>
            <p className="mt-1 text-sm text-muted">
              Create a meetup to see its schedule, responses, and status here.
            </p>
          </div>
        )}
 
        {canWithdrawMeeting ? (
          <dialog
            ref={withdrawalDialogRef}
            aria-labelledby="withdrawal-dialog-message"
            onCancel={(event) => {
              if (withdrawalPending) {
                event.preventDefault();
              } else {
                setWithdrawalDialogOpen(false);
              }
            }}
            onClose={() => {
              setWithdrawalDialogOpen(false);
              if (locallyWithdrawnMeetingId === meeting?.id) {
                document.getElementById("upcoming-heading")?.focus();
              } else {
                withdrawalButtonRef.current?.focus();
              }
            }}
            className="w-[calc(100%-2rem)] max-w-md rounded-2xl border border-app-border bg-white p-6 text-ink shadow-xl backdrop:bg-black/40"
          >
            <p id="withdrawal-dialog-message" className="text-lg font-semibold">
              Are you sure you can’t make it?
            </p>
            {withdrawalError ? (
              <p role="alert" className="mt-3 text-sm text-rose-700">
                {withdrawalError}
              </p>
            ) : null}
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                disabled={withdrawalPending}
                onClick={() => setWithdrawalDialogOpen(false)}
                className="min-h-11 rounded-lg border border-zinc-300 bg-white px-4 py-2.5 text-sm font-medium text-zinc-800 hover:bg-zinc-50 disabled:cursor-wait disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={withdrawalPending}
                onClick={() => void confirmMeetingWithdrawal()}
                className="min-h-11 rounded-lg bg-rose-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-rose-700 disabled:cursor-wait disabled:opacity-60"
              >
                {withdrawalPending ? "Confirming…" : "Confirm"}
              </button>
            </div>
          </dialog>
        ) : null}
      </section>
    </>
  );
}
 