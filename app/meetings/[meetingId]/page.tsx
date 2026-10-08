"use client";

import Link from "next/link";
import { use, useCallback, useEffect, useState, useSyncExternalStore } from "react";
import MeetingMap from "../../../components/meeting-map";
import type { TransportMode } from "../../../types/travel";

type Coordinates = {
  latitude: number;
  longitude: number;
};

type Participant = {
  id: string;
  name: string;
  organizer: boolean;
  responseStatus: string;
  approximateLocation: Coordinates | null;
  transportMode: TransportMode | null;
  votedCandidateId: string | null;
};

type Recommendation = {
  id: string;
  rank: number;
  fairnessScore: number;
  averageTravelMinutes: number;
  longestTravelMinutes: number;
  votes: number;
  venue: {
    name: string;
    category: string;
    activityCategory: string;
    location: Coordinates;
    wheelchairAccessible: boolean | null;
    budgetFriendly: boolean | null;
    openingHours: string | null;
  };
};

type MeetingData = {
  meeting: {
    id: string;
    title: string;
    purpose: string;
    startsAt: string;
    durationMinutes: number;
    status: string;
  };
  responses: {
    total: number;
    responded: number;
    waiting: number;
  };
  currentParticipantId: string | null;
  participants: Participant[];
  recommendations: Recommendation[];
};

type ScreenState = "loading" | "ready" | "error";

function formatPurpose(purpose: string) {
  return purpose.replaceAll("_", " ");
}

function formatMeetingTime(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

async function fetchMeetingData(meetingId: string, token: string): Promise<MeetingData> {
  const response = await fetch(`/api/meetings/${meetingId}`, {
    headers: { Authorization: `Bearer ${token}` },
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
  const [votePending, setVotePending] = useState("");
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
    if (!meetingId || !token) return;
    try {
      const payload = await fetchMeetingData(meetingId, token);
      setData(payload);
      setError("");
      setSelectedRecommendation((current) =>
        payload.recommendations.some(
          (recommendation: Recommendation) => recommendation.id === current,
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
    if (!token) return;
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
          Authorization: `Bearer ${token}`,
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

  const selected = data?.recommendations.find(
    (recommendation) => recommendation.id === selectedRecommendation,
  );

  return (
    <main className="meeting-shell">
      <header className="meeting-topbar">
        <Link className="brand-lockup" href="/" aria-label="Convene home">
          <span className="brand-mark" aria-hidden="true">c</span>
          <span>convene</span>
        </Link>
        {data && (
          <div className="meeting-topbar-meta">
            <span className="meeting-status">
              <span className="status-dot" />
              {formatPurpose(data.meeting.status)}
            </span>
            <span className="topbar-divider" />
            <span>{formatMeetingTime(data.meeting.startsAt)}</span>
          </div>
        )}
        <span className="topbar-lock" aria-label="Private meeting">
          <LockIcon />
          <span>Private meeting</span>
        </span>
      </header>

      {token && screenState === "loading" && (
        <section className="meeting-message" aria-live="polite">
          <span className="loading-spinner" />
          <h1>Loading your meeting</h1>
          <p>Gathering everyone&apos;s approximate locations and venue ideas.</p>
        </section>
      )}

      {(!token || screenState === "error") && (
        <section className="meeting-message meeting-error">
          <span className="message-icon"><PinIcon /></span>
          <h1>We couldn&apos;t open this meeting</h1>
          <p>{error || "Open this page using the personal invitation link for this meeting."}</p>
          {token && <button className="button button-secondary" onClick={() => void loadMeeting()}>Try again</button>}
        </section>
      )}

      {screenState === "ready" && data && (
        <>
          <section className="meeting-heading">
            <div>
              <div className="eyebrow">GROUP MEETUP</div>
              <h1>{data.meeting.title}</h1>
              <p>
                Find the fairest spot for everyone. Member pins are approximate to protect
                privacy.
              </p>
            </div>
            <div className="response-summary">
              <span className="avatar-stack" aria-hidden="true">
                {data.participants.slice(0, 4).map((participant, index) => (
                  <span className={`avatar avatar-${index}`} key={participant.id}>
                    {participant.name.charAt(0).toUpperCase()}
                  </span>
                ))}
              </span>
              <span><strong>{data.responses.responded}</strong> of {data.responses.total} responded</span>
            </div>
          </section>

          {(error || notice) && (
            <div className={error ? "inline-alert" : "inline-notice"} role="status">
              {error || notice}
              {error && <button aria-label="Dismiss error" onClick={() => setError("")}>×</button>}
            </div>
          )}

          <div className="meeting-content">
            <section className="map-panel" aria-label="Map showing members and suggested venues">
              <div className="map-panel-heading">
                <div>
                  <span className="eyebrow">MEETING AREA</span>
                  <h2>Everyone, in one place</h2>
                </div>
                <div className="map-legend">
                  <span><i className="legend-member" /> Members</span>
                  <span><i className="legend-venue" /> Suggested spots</span>
                  <span><i className="legend-route" /> Routes</span>
                </div>
              </div>
              <MeetingMap
                participants={data.participants}
                recommendations={data.recommendations}
                selectedRecommendationId={selectedRecommendation}
                onSelectRecommendation={setSelectedRecommendation}
              />
              <div className="map-footnote">
                <LockIcon />
                Member locations are intentionally approximate
              </div>
            </section>

            <aside className="recommendations-panel">
              <div className="recommendations-heading">
                <div>
                  <span className="eyebrow">THOUGHTFUL PICKS</span>
                  <h2>Recommended spots</h2>
                </div>
                <div className="recommendations-actions">
                  <button
                    className="refresh-button"
                    onClick={() => void loadMeeting()}
                    aria-label="Refresh meeting and recommendations"
                    title="Refresh"
                  >
                    <RefreshIcon />
                  </button>
                  <span className="recommendation-count">{data.recommendations.length}</span>
                </div>
              </div>

              {data.recommendations.length === 0 ? (
                <div className="empty-recommendations">
                  <span className="empty-icon"><PinIcon /></span>
                  <h3>Recommendations are on their way</h3>
                  <p>Once enough members share their approximate location, the fairest nearby spots will appear here.</p>
                </div>
              ) : (
                <div className="recommendation-list">
                  {data.recommendations.map((recommendation) => {
                    const isSelected = recommendation.id === selectedRecommendation;
                    const currentParticipant = data.participants.find(
                      (participant) =>
                        participant.id === data.currentParticipantId,
                    );
                    const myVote = currentParticipant?.votedCandidateId === recommendation.id;
                    return (
                      <article
                        key={recommendation.id}
                        className={`recommendation-card${isSelected ? " is-selected" : ""}`}
                        onClick={() => setSelectedRecommendation(recommendation.id)}
                      >
                        <button
                          className="recommendation-select"
                          onClick={() => setSelectedRecommendation(recommendation.id)}
                          aria-label={`Show ${recommendation.venue.name} on map`}
                        >
                          <span className="recommendation-rank">{String(recommendation.rank).padStart(2, "0")}</span>
                          <span className="recommendation-copy">
                            <strong>{recommendation.venue.name}</strong>
                            <span>{formatPurpose(recommendation.venue.category)}</span>
                          </span>
                          <span className={`fairness-badge${recommendation.rank === 1 ? " fairness-best" : ""}`}>
                            {Math.round(recommendation.fairnessScore)}
                            <small>FAIR</small>
                          </span>
                        </button>
                        <div className="recommendation-meta">
                          <span><ClockIcon /> Up to {recommendation.longestTravelMinutes} min</span>
                          <span><PeopleIcon /> {recommendation.votes} {recommendation.votes === 1 ? "vote" : "votes"}</span>
                        </div>
                        {isSelected && (
                          <div className="recommendation-detail">
                            {recommendation.venue.wheelchairAccessible === true && <span>Step-free access</span>}
                            {recommendation.venue.budgetFriendly === true && <span>Budget-friendly</span>}
                            {recommendation.venue.openingHours && <span>{recommendation.venue.openingHours}</span>}
                            <button
                              className={`button vote-button${myVote ? " button-voted" : ""}`}
                              disabled={
                                votePending !== "" ||
                                data.meeting.status === "finalized" ||
                                !currentParticipant?.approximateLocation
                              }
                              onClick={(event) => {
                                event.stopPropagation();
                                void voteFor(recommendation.id);
                              }}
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
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
              {selected && (
                <div className="selected-summary">
                  <span className="selected-summary-icon"><SparkleIcon /></span>
                  <p><strong>{selected.venue.name}</strong> is {selected.rank === 1 ? "the fairest choice for this group." : `ranked #${selected.rank} by travel fairness.`}</p>
                </div>
              )}
            </aside>
          </div>

          <section className="members-strip">
            <div className="members-strip-title">
              <span className="eyebrow">THE GROUP</span>
              <h2>Members</h2>
            </div>
            <div className="member-list">
              {data.participants.map((participant, index) => (
                <div className="member-chip" key={participant.id}>
                  <span className={`avatar avatar-${index % 4}`}>
                    {participant.name.charAt(0).toUpperCase()}
                  </span>
                  <span className="member-chip-copy">
                    <strong>{participant.name}{participant.organizer ? " · host" : ""}</strong>
                    <small>{participant.approximateLocation ? "Approximate location shared" : "Waiting to respond"}</small>
                  </span>
                  <span className={`member-state${participant.approximateLocation ? " is-responded" : ""}`}>
                    {participant.approximateLocation ? "Here" : "Invited"}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
      <footer className="meeting-footer">
        <span>Made for meeting in the middle.</span>
        <span>Map data © OpenStreetMap contributors</span>
      </footer>
    </main>
  );
}

function LockIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <rect x="3" y="7" width="10" height="7" rx="2" />
      <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" />
    </svg>
  );
}

function PinIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" />
      <circle cx="12" cy="10" r="2.5" />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="8" cy="8" r="6" />
      <path d="M8 4.5V8l2.4 1.5" />
    </svg>
  );
}

function PeopleIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="6" cy="5" r="2.2" />
      <path d="M1.8 13c.3-2.1 1.8-3.4 4.2-3.4s3.9 1.3 4.2 3.4M10.2 3.2a2.1 2.1 0 0 1 0 4.1m1.2 2.4c1.6.3 2.5 1.4 2.8 3.3" />
    </svg>
  );
}

function SparkleIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="m10 1 1.7 6.3L18 9l-6.3 1.7L10 17l-1.7-6.3L2 9l6.3-1.7L10 1Z" />
      <path d="m16.5 13 .8 2.7 2.7.8-2.7.8-.8 2.7-.8-2.7-2.7-.8 2.7-.8.8-2.7Z" />
    </svg>
  );
}

function RefreshIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d="M13.5 5.5A5.5 5.5 0 0 0 4 3.6L2.5 5M2.5 5V2.5M2.5 5H5M2.5 10.5A5.5 5.5 0 0 0 12 12.4l1.5-1.4M13.5 11v2.5M13.5 11H11" />
    </svg>
  );
}
