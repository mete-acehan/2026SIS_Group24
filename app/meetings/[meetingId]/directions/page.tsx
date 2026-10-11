"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { use, useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { MeetupHeader } from "../../../meetups/_components/meetup-header";
import { readMeetingSession } from "../../../../lib/meetings/client";
import type { GeocodedLocation } from "../../../../types/location";

const RouteMap = dynamic(() => import("../../../../components/map/RouteMap"), {
  ssr: false,
});

type RoutePoint = { lat: number; lon: number };
type Maneuver = { instruction: string; time?: number };
type Directions = {
  origin: { latitude: number; longitude: number };
  destination: { latitude: number; longitude: number };
  transportMode: string;
  distanceKilometers: number;
  durationSeconds: number;
  route: RoutePoint[];
  maneuvers: Maneuver[];
};

class ExactLocationRequiredError extends Error {}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function decodePolyline(encoded: string, precision = 6): RoutePoint[] {
  const factor = 10 ** precision;
  const points: RoutePoint[] = [];
  let index = 0;
  let latitude = 0;
  let longitude = 0;

  const readDelta = () => {
    let result = 0;
    let shift = 0;
    let byte: number;
    do {
      if (index >= encoded.length) throw new Error("Valhalla returned an incomplete route shape.");
      byte = encoded.charCodeAt(index++) - 63;
      if (byte < 0 || byte > 63 || shift > 30) {
        throw new Error("Valhalla returned an invalid route shape.");
      }
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    return result & 1 ? ~(result >> 1) : result >> 1;
  };

  while (index < encoded.length) {
    latitude += readDelta();
    longitude += readDelta();
    points.push({ lat: latitude / factor, lon: longitude / factor });
  }
  if (points.length < 2) throw new Error("Valhalla returned an empty route shape.");
  return points;
}

function parseDirections(value: unknown): Directions {
  if (
    !isRecord(value) ||
    !isRecord(value.origin) ||
    !isRecord(value.destination) ||
    !isRecord(value.route) ||
    !isRecord(value.route.trip) ||
    !isRecord(value.route.trip.summary) ||
    !Array.isArray(value.route.trip.legs)
  ) {
    throw new Error("The directions response was invalid.");
  }
  const origin = value.origin;
  const destination = value.destination;
  const summary = value.route.trip.summary;
  if (
    typeof origin.latitude !== "number" ||
    typeof origin.longitude !== "number" ||
    typeof destination.latitude !== "number" ||
    typeof destination.longitude !== "number" ||
    typeof value.transportMode !== "string" ||
    typeof summary.length !== "number" ||
    typeof summary.time !== "number"
  ) {
    throw new Error("The directions response was incomplete.");
  }

  const legs = value.route.trip.legs.filter(isRecord);
  const routePoints = legs.flatMap((leg) =>
    typeof leg.shape === "string" ? decodePolyline(leg.shape) : [],
  );
  const maneuvers = legs.flatMap((leg) =>
    Array.isArray(leg.maneuvers)
      ? leg.maneuvers.flatMap((item) =>
          isRecord(item) && typeof item.instruction === "string"
            ? [{
                instruction: item.instruction,
                ...(typeof item.time === "number" ? { time: item.time } : {}),
              }]
            : [],
        )
      : [],
  );

  return {
    origin: { latitude: origin.latitude, longitude: origin.longitude },
    destination: { latitude: destination.latitude, longitude: destination.longitude },
    transportMode: value.transportMode,
    distanceKilometers: summary.length,
    durationSeconds: summary.time,
    route: routePoints,
    maneuvers,
  };
}

function formatDuration(seconds: number) {
  const minutes = Math.round(seconds / 60);
  const hours = Math.floor(minutes / 60);
  return hours ? `${hours}h ${minutes % 60}m` : `${minutes} min`;
}

function readParticipantToken(meetingId: string): string {
  const fragmentToken = new URLSearchParams(window.location.hash.slice(1)).get("invite");
  if (fragmentToken) return fragmentToken;
  try {
    const storedToken = window.sessionStorage.getItem(`convene:meeting:${meetingId}`);
    if (storedToken) return storedToken;
  } catch {
    return "";
  }
  try {
    const session = readMeetingSession();
    return session?.meetingId === meetingId ? session.organizerInvite.inviteToken : "";
  } catch {
    return "";
  }
}

export default function MeetingDirectionsPage({
  params,
}: {
  params: Promise<{ meetingId: string }>;
}) {
  const { meetingId } = use(params);
  const [directions, setDirections] = useState<Directions | null>(null);
  const [requestLoading, setRequestLoading] = useState(true);
  const [requestError, setRequestError] = useState("");
  const [needsLocation, setNeedsLocation] = useState(false);
  const [locationQuery, setLocationQuery] = useState("");
  const [locationResults, setLocationResults] = useState<GeocodedLocation[]>([]);
  const [selectedLocation, setSelectedLocation] = useState<GeocodedLocation | null>(null);
  const [locationBusy, setLocationBusy] = useState(false);
  const [locationError, setLocationError] = useState("");
  const [retry, setRetry] = useState(0);
  const token = useSyncExternalStore(
    useCallback((onChange) => {
      window.addEventListener("hashchange", onChange);
      return () => window.removeEventListener("hashchange", onChange);
    }, []),
    useCallback(() => readParticipantToken(meetingId), [meetingId]),
    () => "",
  );
  const loading = token ? requestLoading : false;
  const error = token
    ? requestError
    : "Open this page from your personal meeting invitation to verify your directions.";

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
      // Keep the invitation fragment if this browser cannot store session tokens.
    }
  }, [meetingId, token]);

  useEffect(() => {
    if (!token) return;
    let active = true;
    void fetch(`/api/meetings/${encodeURIComponent(meetingId)}/directions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    })
      .then(async (response) => {
        const payload: unknown = await response.json();
        if (!response.ok) {
          if (isRecord(payload) && payload.code === "EXACT_LOCATION_REQUIRED") {
            throw new ExactLocationRequiredError(
              typeof payload.error === "string" ? payload.error : "Add your private starting point.",
            );
          }
          throw new Error(
            isRecord(payload) && typeof payload.error === "string"
              ? payload.error
              : "Directions could not be loaded.",
          );
        }
        return parseDirections(payload);
      })
      .then((result) => {
        if (active) {
          setDirections(result);
          setNeedsLocation(false);
        }
      })
      .catch((requestError: unknown) => {
        if (active) {
          if (requestError instanceof ExactLocationRequiredError) {
            setNeedsLocation(true);
            setRequestError("");
            return;
          }
          setRequestError(
            requestError instanceof Error
              ? requestError.message
              : "Directions could not be loaded.",
          );
        }
      })
      .finally(() => {
        if (active) setRequestLoading(false);
      });
    return () => {
      active = false;
    };
  }, [meetingId, retry, token]);

  async function searchStartingPoint(event: React.FormEvent) {
    event.preventDefault();
    if (!locationQuery.trim()) {
      setLocationError("Enter an address, suburb, or landmark.");
      return;
    }
    setLocationBusy(true);
    setLocationError("");
    try {
      const response = await fetch("/api/geocode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: locationQuery.trim(), limit: 5 }),
      });
      const payload: unknown = await response.json();
      if (
        !response.ok ||
        !isRecord(payload) ||
        !Array.isArray(payload.results) ||
        !payload.results.every(
          (item) =>
            isRecord(item) &&
            typeof item.label === "string" &&
            isRecord(item.coordinates) &&
            typeof item.coordinates.latitude === "number" &&
            typeof item.coordinates.longitude === "number",
        )
      ) {
        throw new Error(
          isRecord(payload) && typeof payload.error === "string"
            ? payload.error
            : "Location search could not be completed.",
        );
      }
      const results = payload.results as GeocodedLocation[];
      setLocationResults(results);
      setSelectedLocation(results[0] ?? null);
      if (results.length === 0) setLocationError("No places found. Try a more specific address.");
    } catch (searchError) {
      setLocationError(
        searchError instanceof Error ? searchError.message : "Location search could not be completed.",
      );
    } finally {
      setLocationBusy(false);
    }
  }

  async function saveStartingPoint() {
    if (!token || !selectedLocation) return;
    setLocationBusy(true);
    setLocationError("");
    try {
      const response = await fetch(
        `/api/meetings/${encodeURIComponent(meetingId)}/directions/location`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ coordinates: selectedLocation.coordinates }),
        },
      );
      const payload: unknown = await response.json();
      if (!response.ok) {
        throw new Error(
          isRecord(payload) && typeof payload.error === "string"
            ? payload.error
            : "Your private starting point could not be saved.",
        );
      }
      setRequestLoading(true);
      setRetry((attempt) => attempt + 1);
    } catch (saveError) {
      setLocationError(
        saveError instanceof Error ? saveError.message : "Your private starting point could not be saved.",
      );
    } finally {
      setLocationBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-zinc-50">
      <MeetupHeader backHref={`/meetings/${meetingId}`} />
      <main className="mx-auto w-full max-w-5xl px-5 py-8 sm:px-8 sm:py-10">
        <p className="text-sm font-semibold tracking-wide text-blue-600">MEETING DIRECTIONS</p>
        <h1 className="mt-1 text-3xl font-semibold text-zinc-900">Directions to the finalized venue</h1>
        <p className="mt-2 text-zinc-600">
          Only your private submitted starting point and the selected venue are shown. Other participants&apos; locations are not included.
        </p>

        {loading ? (
          <p role="status" className="mt-6 rounded-xl border border-zinc-200 bg-white p-5 text-zinc-600">
            Calculating your route with Valhalla…
          </p>
        ) : null}
        {error ? (
          <section className="mt-6 rounded-xl border border-rose-200 bg-white p-5">
            <p role="alert" className="text-sm text-rose-700">{error}</p>
            {token ? (
              <button
                type="button"
                onClick={() => {
                  setRequestError("");
                  setRequestLoading(true);
                  setRetry((attempt) => attempt + 1);
                }}
                className="mt-4 min-h-10 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white"
              >
                Try again
              </button>
            ) : null}
            {needsLocation ? (
              <section className="mt-6 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6">
                <h2 className="font-semibold text-zinc-900">Set your private starting point</h2>
                <p className="mt-1 text-sm text-zinc-600">
                  This may be an older response made before private coordinates were saved. Your selection is only used for your route and is not shown to the group.
                </p>
                <form onSubmit={(event) => void searchStartingPoint(event)} className="mt-4 flex flex-col gap-3 sm:flex-row">
                  <input
                    value={locationQuery}
                    onChange={(event) => setLocationQuery(event.target.value)}
                    maxLength={200}
                    autoComplete="street-address"
                    placeholder="Address, suburb, or landmark"
                    className="min-h-11 min-w-0 flex-1 rounded-lg border border-zinc-300 px-4 py-2 text-zinc-900"
                  />
                  <button
                    type="submit"
                    disabled={locationBusy}
                    className="min-h-11 rounded-lg border border-zinc-300 px-5 py-2 text-sm font-medium text-zinc-800 disabled:opacity-60"
                  >
                    {locationBusy ? "Searching…" : "Search"}
                  </button>
                </form>
                {locationResults.length ? (
                  <fieldset className="mt-4 space-y-2">
                    <legend className="text-sm font-medium text-zinc-700">Choose your starting point</legend>
                    {locationResults.map((location) => (
                      <label key={location.label} className="flex cursor-pointer items-center gap-3 rounded-lg border border-zinc-200 p-3 text-sm">
                        <input
                          type="radio"
                          name="private-starting-point"
                          checked={selectedLocation === location}
                          onChange={() => setSelectedLocation(location)}
                        />
                        <span>{location.label}</span>
                      </label>
                    ))}
                  </fieldset>
                ) : null}
                {selectedLocation ? (
                  <button
                    type="button"
                    onClick={() => void saveStartingPoint()}
                    disabled={locationBusy}
                    className="mt-4 min-h-11 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white disabled:opacity-60"
                  >
                    {locationBusy ? "Saving…" : "Save privately and get directions"}
                  </button>
                ) : null}
                {locationError ? <p role="alert" className="mt-3 text-sm text-rose-700">{locationError}</p> : null}
              </section>
            ) : null}
          </section>
        ) : null}
        {directions ? (
          <>
            <section className="mt-6 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6">
              <p className="font-semibold text-blue-900">
                About {formatDuration(directions.durationSeconds)} · {directions.distanceKilometers.toFixed(2)} km
              </p>
              <p className="mt-1 text-sm text-zinc-600">
                Valhalla {directions.transportMode.replaceAll("_", " ")} estimate.
              </p>
              <div className="relative mt-5 h-[min(65vh,560px)] min-h-[360px] overflow-hidden rounded-xl border border-zinc-200">
                <RouteMap
                  origin={{
                    lat: directions.origin.latitude,
                    lon: directions.origin.longitude,
                  }}
                  destination={{
                    lat: directions.destination.latitude,
                    lon: directions.destination.longitude,
                  }}
                  route={directions.route}
                />
              </div>
            </section>
            {directions.maneuvers.length ? (
              <section className="mt-5 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6">
                <h2 className="font-semibold text-zinc-900">Route steps</h2>
                <ol className="mt-4 space-y-4 text-sm">
                  {directions.maneuvers.map((maneuver, index) => (
                    <li key={`${index}-${maneuver.instruction}`} className="flex gap-3">
                      <span className="font-semibold text-blue-600">{index + 1}</span>
                      <div>
                        <p className="font-medium text-zinc-800">{maneuver.instruction}</p>
                        {maneuver.time !== undefined ? (
                          <p className="text-zinc-500">{formatDuration(maneuver.time)}</p>
                        ) : null}
                      </div>
                    </li>
                  ))}
                </ol>
              </section>
            ) : null}
          </>
        ) : null}
        <Link href={`/meetings/${meetingId}`} className="mt-6 inline-flex rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50">
          Back to meeting
        </Link>
      </main>
    </div>
  );
}
