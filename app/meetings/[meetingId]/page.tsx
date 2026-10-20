"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { use, useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { RecommendationCard } from "../../../components/meetings/RecommendationCard";
import type { MeetingData } from "../../../lib/meetings/client";
import { MeetingEditForm } from "./MeetingEditForm";
import {
  groupRecommendationsByVenue,
  presentParticipant,
  presentRecommendation,
} from "../../../lib/meetings/presentation";
import { MeetupHeader } from "../../meetups/_components/meetup-header";
import MeetingResponseForm from "./MeetingResponseForm";

const RecommendationsMap = dynamic(
  () => import("../../meetups/_components/recommendations-map"),
  { ssr: false },
);

type ScreenState = "loading" | "ready" | "error";

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

function toIcsDate(value: string): string {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) throw new Error("The meeting time is invalid.");
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

function downloadCalendarInvite(
  meeting: MeetingData["meeting"],
  candidate: MeetingData["recommendations"][number],
) {
  const details = [
    `${meeting.purpose === "custom" ? meeting.customPurpose : meeting.purpose} meetup`,
    `Convene meeting ID: ${meeting.id}`,
  ].join("\n");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Convene//Meeting Calendar//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${meeting.id}@convene`,
    `DTSTAMP:${toIcsDate(new Date().toISOString())}`,
    `DTSTART:${toIcsDate(meeting.startsAt)}`,
    `DTEND:${toIcsDate(meeting.endsAt)}`,
    `SUMMARY:${escapeIcsText(meeting.title)}`,
    `LOCATION:${escapeIcsText(candidate.venue.name)}`,
    `DESCRIPTION:${escapeIcsText(details)}`,
    `GEO:${candidate.venue.location.latitude};${candidate.venue.location.longitude}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  const file = new Blob([`${lines.join("\r\n")}\r\n`], { type: "text/calendar;charset=utf-8" });
  const objectUrl = URL.createObjectURL(file);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = `${meeting.title.replace(/[^a-z0-9-_]+/gi, "-").replace(/^-|-$/g, "") || "convene-meeting"}.ics`;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
}

async function fetchMeetingData(meetingId: string, token: string): Promise<MeetingData> {
  const response = await fetch(`/api/meetings/${meetingId}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    cache: "no-store",
  });
  const payload = await response.json();
  if (!response.ok) {
    throw new Error(
      typeof payload.error === "string" ? payload.error : "Meeting could not be loaded.",
    );
  }
  return payload as MeetingData;
}

export default function MeetingPage({
  params,
}: {
  params: Promise<{ meetingId: string }>;
}) {
  const { meetingId } = use(params);
  const [data, setData] = useState<MeetingData | null>(null);
  const [screenState, setScreenState] = useState<ScreenState>("loading");
  const [error, setError] = useState("");
  const [selectedRecommendation, setSelectedRecommendation] = useState("");
  const [includeUnknownOpeningHours, setIncludeUnknownOpeningHours] = useState(false);
  const [isEditingResponse, setIsEditingResponse] = useState(false);
  const [isEditingMeeting, setIsEditingMeeting] = useState(false);
  const [votePending, setVotePending] = useState("");
  const [actionPending, setActionPending] = useState("");
  const [notice, setNotice] = useState("");

  const token = useSyncExternalStore(
    useCallback((onChange) => {
      window.addEventListener("hashchange", onChange);
      window.addEventListener("popstate", onChange);
      return () => {
        window.removeEventListener("hashchange", onChange);
        window.removeEventListener("popstate", onChange);
      };
    }, []),
    useCallback(() => {
      const fragment = new URLSearchParams(window.location.hash.slice(1));
      const inviteToken = fragment.get("invite");
      if (inviteToken) return inviteToken;
      try {
        return window.sessionStorage.getItem(`convene:meeting:${meetingId}`) ?? "";
      } catch {
        return "";
      }
    }, [meetingId]),
    () => "",
  );

  useEffect(() => {
    const fragmentToken = new URLSearchParams(window.location.hash.slice(1)).get("invite");
    if (!fragmentToken) return;
    try {
      window.sessionStorage.setItem(`convene:meeting:${meetingId}`, fragmentToken);
      window.history.replaceState(
        window.history.state,
        "",
        `${window.location.pathname}${window.location.search}`,
      );
    } catch {
      // Keep the invitation fragment in the URL if session storage is unavailable.
    }
  }, [meetingId, token]);

  const loadMeeting = useCallback(async () => {
    if (!meetingId) return;
    try {
      const payload = await fetchMeetingData(meetingId, token);
      setData(payload);
      setError("");
      setSelectedRecommendation((current) =>
        payload.recommendations.some(
          (recommendation) => recommendation.id === current,
        )
          ? current
          : payload.recommendations[0]?.id ?? "",
      );
      setScreenState("ready");
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Meeting could not be loaded.");
      setScreenState("error");
    }
  }, [meetingId, token]);

  useEffect(() => {
    let active = true;
    void fetchMeetingData(meetingId, token)
      .then((payload) => {
        if (!active) return;
        setData(payload);
        setSelectedRecommendation((current) =>
          payload.recommendations.some(
            (recommendation) => recommendation.id === current,
          )
            ? current
            : payload.recommendations[0]?.id ?? "",
        );
        setScreenState("ready");
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Meeting could not be loaded.",
        );
        setScreenState("error");
      });
    return () => {
      active = false;
    };
  }, [meetingId, token]);

  async function voteFor(recommendationId: string) {
    setVotePending(recommendationId);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/meetings/${meetingId}/votes`, {
        method: "POST",
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ candidateId: recommendationId }),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(typeof payload.error === "string" ? payload.error : "Vote could not be saved.");
      }
      setNotice("Your vote has been saved.");
      await loadMeeting();
    } catch (voteError) {
      setError(voteError instanceof Error ? voteError.message : "Vote could not be saved.");
    } finally {
      setVotePending("");
    }
  }

  async function generateRecommendations() {
    setActionPending("recommendations");
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/meetings/${meetingId}/recommendations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ includeUnknownOpeningHours }),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(typeof payload.error === "string" ? payload.error : "Recommendations could not be generated.");
      }
      setNotice("Recommendations have been updated.");
      await loadMeeting();
    } catch (recommendationError) {
      setError(recommendationError instanceof Error ? recommendationError.message : "Recommendations could not be generated.");
    } finally {
      setActionPending("");
    }
  }

  async function finalizeMeeting(candidateId: string) {
    setActionPending("finalize");
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/meetings/${meetingId}/finalize`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ candidateId }),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(typeof payload.error === "string" ? payload.error : "The meeting could not be finalised.");
      }
      setNotice("The meeting has been finalised.");
      await loadMeeting();
    } catch (finalizeError) {
      setError(finalizeError instanceof Error ? finalizeError.message : "The meeting could not be finalised.");
    } finally {
      setActionPending("");
    }
  }

  async function reopenMeeting() {
    setActionPending("reopen");
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/meetings/${meetingId}/reopen`, { method: "POST" });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(
          typeof payload.error === "string" ? payload.error : "The meeting could not be reopened.",
        );
      }
      setNotice("The meeting is open for changes again.");
      await loadMeeting();
    } catch (reopenError) {
      setError(reopenError instanceof Error ? reopenError.message : "The meeting could not be reopened.");
    } finally {
      setActionPending("");
    }
  }

  const selected = data?.recommendations.find(
    (recommendation) => recommendation.id === selectedRecommendation,
  );
  const currentParticipant = data?.participants.find(
    (participant) => participant.id === data.currentParticipantId,
  );
  const mapParticipants = useMemo(
    () => data?.participants.map(presentParticipant) ?? [],
    [data?.participants],
  );
  const recommendations = useMemo(
    () =>
      data
        ? data.recommendations.map((candidate) =>
            presentRecommendation(candidate, data.meeting, data.responses.responded),
          )
        : [],
    [data],
  );
  const venueGroups = useMemo(
    () => groupRecommendationsByVenue(recommendations),
    [recommendations],
  );
  const selectedPresentation = recommendations.find(
    (recommendation) => recommendation.id === selectedRecommendation,
  );
  const selectedVenueId = selectedPresentation?.venueId ?? "";
  const finalisedRecommendation = data?.meeting.finalCandidateId
    ? data.recommendations.find((candidate) => candidate.id === data.meeting.finalCandidateId)
    : undefined;

  function selectVenue(venueId: string) {
    const group = venueGroups.find((times) => times[0]?.venueId === venueId);
    if (!group?.length) return;
    setSelectedRecommendation(
      group.find((time) => time.id === selectedRecommendation)?.id ?? group[0].id,
    );
  }

  return (
    <div className="min-h-screen bg-zinc-50">
      <MeetupHeader backHref="/" />
      <main className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8 sm:py-10">
        {screenState === "loading" && (
          <p role="status" className="rounded-xl border border-zinc-200 bg-white p-6 text-sm text-zinc-600">
            Loading your meeting…
          </p>
        )}

        {screenState === "error" && (
          <section className="rounded-2xl border border-zinc-200 bg-white p-6">
            <h1 className="text-xl font-semibold text-zinc-900">We couldn&apos;t open this meeting</h1>
            <p role="alert" className="mt-2 text-sm text-rose-700">
              {error || "Sign in with the account that was invited to this meeting, or open your personal invitation link."}
            </p>
            {screenState === "error" && (
              <button
                type="button"
                onClick={() => void loadMeeting()}
                className="mt-4 min-h-11 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                Try again
              </button>
            )}
          </section>
        )}

        {screenState === "ready" && data && (
          <>
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row">
              <div>
                <p className="text-sm font-semibold tracking-wide text-blue-600">
                  {data.meeting.title.toUpperCase()}
                </p>
                <h1 className="mt-1 text-3xl font-semibold text-zinc-900">
                  Meeting recommendations
                </h1>
                <p className="mt-2 text-zinc-500">
                  Based on {data.responses.responded} submitted responses. Each option shows how many participants can attend.
                </p>
              </div>
              <div className="flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-4 py-2 text-sm text-zinc-600">
                <span className="font-semibold text-zinc-900">{data.responses.responded}</span>
                of {data.responses.total} responded
              </div>
            </div>

            {data.isOrganizer && data.meeting.status !== "cancelled" ? (
              <section className="mt-6 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6">
                <h2 className="font-semibold text-zinc-900">Host actions</h2>
                {data.meeting.status !== "finalized" ? (
                  <>
                    <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-lg border border-zinc-200 p-3">
                      <input
                        type="checkbox"
                        checked={includeUnknownOpeningHours}
                        onChange={(event) => setIncludeUnknownOpeningHours(event.target.checked)}
                        className="mt-0.5 size-4 accent-blue-600"
                      />
                      <span>
                        <span className="block text-sm font-medium text-zinc-900">
                          Include venues without listed opening hours
                        </span>
                        <span className="mt-1 block text-xs text-zinc-500">
                          Their opening status is unknown, so check with the venue before choosing a time.
                        </span>
                      </span>
                    </label>
                    <button
                      type="button"
                      aria-expanded={isEditingMeeting}
                      onClick={() => setIsEditingMeeting((current) => !current)}
                      className="mt-4 min-h-11 rounded-lg border border-zinc-300 px-4 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
                    >
                      {isEditingMeeting ? "Close meeting editor" : "Edit meeting & invite friends"}
                    </button>
                    {isEditingMeeting ? (
                      <MeetingEditForm
                        meeting={data.meeting}
                        existingInviteeIds={data.participants.flatMap((participant) =>
                          participant.userId ? [participant.userId] : [],
                        )}
                        onCancel={() => setIsEditingMeeting(false)}
                        onSaved={() => {
                          setIsEditingMeeting(false);
                          setNotice("Meeting details have been updated. Existing responses have been kept.");
                          void loadMeeting();
                        }}
                      />
                    ) : null}
                  </>
                ) : null}
                {data.meeting.status === "finalized" ? (
                  <button
                    type="button"
                    disabled={actionPending !== ""}
                    onClick={() => void reopenMeeting()}
                    className="mt-4 min-h-11 rounded-lg border border-blue-300 px-4 text-sm font-medium text-blue-800 hover:bg-blue-50 disabled:opacity-60"
                  >
                    {actionPending === "reopen" ? "Reopening…" : "Reopen meeting"}
                  </button>
                ) : null}
                {data.meeting.status !== "finalized" && data.responses.responded >= 2 ? (
                  <button
                    type="button"
                    onClick={() => void generateRecommendations()}
                    disabled={actionPending !== ""}
                    className="mt-4 min-h-11 rounded-lg bg-blue-600 px-4 text-sm font-medium text-white disabled:opacity-60"
                  >
                    {actionPending === "recommendations"
                      ? "Finding venues…"
                      : data.meeting.status === "collecting_responses"
                        ? `Find fair venues (${data.responses.responded}/2 responses)`
                        : "Update recommendations"}
                  </button>
                ) : null}
              </section>
            ) : null}

            {currentParticipant && (
              <section className="mt-6 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                  <div>
                    <h2 className="font-semibold text-zinc-900">Your response</h2>
                    <p className="mt-1 text-sm text-zinc-500">
                      {currentParticipant.approximateLocation
                        ? "Your availability, location, and preferences have been submitted."
                        : "Share your availability, starting location, and preferences to help find the fairest option."}
                    </p>
                  </div>
                  {currentParticipant.approximateLocation &&
                    data.meeting.status !== "finalized" &&
                    !isEditingResponse ? (
                    <button
                      type="button"
                      onClick={() => setIsEditingResponse(true)}
                      className="min-h-11 rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
                    >
                      Edit your response
                    </button>
                  ) : null}
                </div>
              </section>
            )}

            {currentParticipant && data.meeting.status !== "finalized" &&
              (!currentParticipant.approximateLocation || isEditingResponse) && (
              <MeetingResponseForm
                meetingId={meetingId}
                token={token}
                availabilityStartsAt={data.meeting.availabilityStartsAt}
                availabilityEndsAt={data.meeting.availabilityEndsAt}
                durationMinutes={data.meeting.durationMinutes}
                participant={currentParticipant}
                onCancel={
                  currentParticipant.approximateLocation
                    ? () => setIsEditingResponse(false)
                    : undefined
                }
                onSubmitted={() => {
                  setIsEditingResponse(false);
                  setNotice("Your response has been saved.");
                  void loadMeeting();
                }}
              />
            )}

            {data.meeting.status === "finalized" && currentParticipant && (
              <section className="mt-6 rounded-2xl border border-blue-100 bg-blue-50 p-5 sm:p-6">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div>
                    <h2 className="font-semibold text-blue-950">Your meeting is finalised</h2>
                    <p className="mt-1 text-sm text-blue-800">
                      Get a Valhalla route from your private submitted location, or download the meeting to your calendar.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {finalisedRecommendation ? (
                      <button
                        type="button"
                        onClick={() => downloadCalendarInvite(data.meeting, finalisedRecommendation)}
                        className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-lg border border-blue-300 bg-white px-5 py-2.5 text-sm font-medium text-blue-800 hover:bg-blue-50"
                      >
                        Download calendar invite (.ics)
                      </button>
                    ) : null}
                    <Link
                      href={`/meetings/${meetingId}/directions`}
                      className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
                    >
                      Get directions
                    </Link>
                  </div>
                </div>
              </section>
            )}

            {(error || notice) && (
              <p
                className={`mt-5 rounded-lg px-4 py-3 text-sm ${error ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700"}`}
                role={error ? "alert" : "status"}
              >
                {error || notice}
              </p>
            )}

            {selectedPresentation ? (
              <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="flex flex-col gap-4">
                {venueGroups.map((times) => {
                  const recommendation =
                    times.find((time) => time.id === selectedRecommendation) ?? times[0];
                  const isSelected = times[0]?.venueId === selectedVenueId;
                  const myVote =
                    currentParticipant?.votedCandidateId === recommendation.id;
                  return (
                    <RecommendationCard
                      key={times[0].venueId}
                      venue={recommendation}
                      venueRank={Math.min(...times.map((time) => time.rank))}
                      suitableTimes={times}
                      selectedTimeId={recommendation.id}
                      selected={isSelected}
                      onSelect={() => selectVenue(times[0].venueId)}
                      onSelectTime={setSelectedRecommendation}
                      actions={
                        <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={
                            votePending !== "" ||
                            data.meeting.status === "finalized" ||
                            !currentParticipant?.approximateLocation
                          }
                          onClick={(event) => {
                            event.stopPropagation();
                            void voteFor(recommendation.id);
                          }}
                          className={`min-h-11 rounded-lg px-4 py-2 text-sm font-medium sm:col-span-2 ${
                            myVote
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-blue-50 text-blue-700 hover:bg-blue-100"
                          } disabled:cursor-not-allowed disabled:opacity-60`}
                        >
                          {votePending === recommendation.id
                            ? "Saving…"
                            : myVote
                              ? "Vote recorded"
                              : currentParticipant?.approximateLocation
                                ? "Vote for this spot"
                                : "Share your location to vote"}
                        </button>
                        </div>
                      }
                    />
                  );
                })}
              </div>
              <div className="flex flex-col gap-4 lg:sticky lg:top-5 lg:self-start">
                <section
                  aria-label="Recommendation map preview"
                  className="relative min-h-[520px] overflow-hidden rounded-2xl border border-zinc-200 bg-[#f4f7f8] lg:h-[calc(100vh-10rem)] lg:max-h-[640px]"
                >
                  <RecommendationsMap
                    participants={mapParticipants}
                    recommendations={venueGroups.map((times) => times[0])}
                    selectedId={selectedVenueId}
                    onSelect={selectVenue}
                  />
                  <div className="pointer-events-none absolute left-4 top-4 z-10 max-w-[calc(100%-2rem)] rounded-xl bg-white/95 p-3 shadow-sm backdrop-blur-sm">
                    <p className="truncate font-medium text-zinc-900">
                      {selectedPresentation.name}
                    </p>
                    <p className="text-xs text-zinc-600">
                      {selectedPresentation.dayLabel}, {selectedPresentation.dateLabel} · {selectedPresentation.startTime}–{selectedPresentation.endTime}
                    </p>
                    <p className="mt-1 text-xs text-zinc-500">
                      Blue pins: venues · Avatars: approximate member locations
                    </p>
                  </div>
                </section>
                {data.isOrganizer && data.meeting.status !== "finalized" ? (
                  <div className="rounded-2xl border border-zinc-200 bg-white p-4">
                    <p className="text-sm text-zinc-600">
                      Selected: <span className="font-medium text-zinc-900">{selectedPresentation.name}</span>
                      {" · "}{selectedPresentation.dayLabel}, {selectedPresentation.dateLabel} at {selectedPresentation.startTime}
                    </p>
                    <button
                      type="button"
                      disabled={actionPending !== ""}
                      onClick={() => void finalizeMeeting(selectedRecommendation)}
                      className="mt-3 min-h-11 w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {actionPending === "finalize" ? "Finalising…" : "Finalise this selection"}
                    </button>
                  </div>
                ) : null}
              </div>
              </div>
            ) : (
              <p className="mt-5 rounded-xl bg-white p-5 text-zinc-600">
                No recommendations are available yet. Once enough members respond,
                recommendations will appear here.
              </p>
            )}

            {selected && (
              <div className="mt-6">
                <p className="rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm text-blue-900">
                <strong>{selected.venue.name}</strong> is{" "}
                {selected.rank === 1
                  ? "the fairest choice for this group."
                  : `ranked #${selected.rank} by travel fairness.`}
                </p>
              </div>
            )}

            <section className="mt-8 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6">
              <h2 className="text-lg font-semibold text-zinc-900">Members</h2>
              <ul className="mt-4 divide-y divide-zinc-100">
                {data.participants.map((participant) => (
                  <li key={participant.id} className="flex items-center justify-between gap-3 py-3">
                    <span className="flex min-w-0 items-center gap-3">
                      <span className="grid size-9 flex-none place-items-center rounded-full bg-blue-100 text-sm font-semibold text-blue-700">
                        {participant.name.charAt(0).toUpperCase()}
                      </span>
                      <span className="truncate text-sm font-medium text-zinc-900">
                        {participant.name}{participant.organizer ? " · host" : ""}
                      </span>
                    </span>
                    <span
                      className="flex shrink-0 items-center gap-2 text-sm text-zinc-500"
                      aria-label={participant.responseStatus === "responded" ? "Response submitted" : "Response not submitted"}
                    >
                      <span
                        aria-hidden="true"
                        className={`size-2 rounded-full ${participant.responseStatus === "responded" ? "bg-emerald-500" : "bg-rose-500"}`}
                      />
                      {participant.responseStatus === "responded" ? "Responded" : "Awaiting response"}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
