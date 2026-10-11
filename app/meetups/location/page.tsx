"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import type { GeocodedLocation } from "@/types/location";
import type { TransportMode } from "@/types/travel";

import { MeetupHeader } from "../_components/meetup-header";
import { useMeetupFlow } from "../_state/MeetupFlowProvider";

const TRANSPORTS: { id: TransportMode; label: string }[] = [
  { id: "public_transport", label: "Public transport" },
  { id: "driving", label: "Driving" },
  { id: "walking", label: "Walking" },
  { id: "cycling", label: "Cycling" },
];

export default function LocationPage() {
  const router = useRouter();
  const { state, session, sessionReady, updateSession } = useMeetupFlow();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<GeocodedLocation[]>([]);
  const [selectedLocation, setSelectedLocation] = useState<GeocodedLocation | null>(null);
  const [transportMode, setTransportMode] = useState<TransportMode>(session?.transportMode ?? "public_transport");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function searchLocation(event: React.FormEvent) {
    event.preventDefault();
    if (!query.trim()) {
      setError("Enter an address or suburb to search.");
      return;
    }
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/geocode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: query.trim(), limit: 5 }),
      });
      const payload: unknown = await response.json();
      if (!response.ok || !isGeocodeResponse(payload)) {
        throw new Error(
          isRecord(payload) && typeof payload.error === "string"
            ? payload.error
            : "Location search could not be completed.",
        );
      }
      setResults(payload.results);
      setSelectedLocation(null);
      if (payload.results.length === 0) setError("No locations were found. Try a more specific search.");
    } catch (searchError) {
      setError(searchError instanceof Error ? searchError.message : "Location search could not be completed.");
    } finally {
      setPending(false);
    }
  }

  function continueFlow() {
    if (!session || !selectedLocation) {
      setError("Search for and select your starting location.");
      return;
    }
    updateSession({
      locationQuery: "",
      coordinates: selectedLocation.coordinates,
      transportMode,
    });
    router.push("/meetups/preferences");
  }

  return (
    <div className="min-h-screen bg-zinc-50">
      <MeetupHeader backHref="/meetups/availability" flowStep={2} />
      <main className="mx-auto w-full max-w-3xl px-5 py-8 sm:px-8 sm:py-10">
        {!sessionReady || !session ? (
          <p role="status" className="rounded-xl bg-white p-6 text-zinc-700">
            {!sessionReady ? "Loading your meeting…" : "Open your personal invitation link to continue."}
          </p>
        ) : (
          <>
            <p className="text-sm font-semibold tracking-wide text-blue-600">{state.draft.name.toUpperCase()} · {session.organizerInvite.name.toUpperCase()}</p>
            <h1 className="mt-1 text-3xl font-semibold text-zinc-900">Where are you coming from?</h1>
            <p className="mt-2 text-zinc-500">Search for the place you expect to travel from. We store only an approximate location.</p>

            <form onSubmit={searchLocation} className="mt-7 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6">
              <label htmlFor="starting-location" className="block text-sm font-medium text-zinc-900">Address, suburb, or landmark</label>
              <div className="mt-2 flex flex-col gap-3 sm:flex-row">
                <input
                  id="starting-location"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  autoComplete="street-address"
                  maxLength={200}
                  placeholder="e.g. Newtown, Sydney"
                  className="min-h-11 min-w-0 flex-1 rounded-lg border border-zinc-300 px-4 py-2 text-zinc-900 placeholder:text-zinc-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
                <button type="submit" disabled={pending} className="min-h-11 rounded-lg border border-zinc-300 px-5 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50 disabled:opacity-60">
                  {pending ? "Searching…" : "Search"}
                </button>
              </div>
              {results.length > 0 ? (
                <fieldset className="mt-4 space-y-2">
                  <legend className="text-sm font-medium text-zinc-700">Choose the matching location</legend>
                  {results.map((result, index) => (
                    <label key={`${result.label}-${index}`} className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-sm ${selectedLocation === result ? "border-blue-500 bg-blue-50" : "border-zinc-200"}`}>
                      <input type="radio" name="geocode-result" checked={selectedLocation === result} onChange={() => setSelectedLocation(result)} />
                      <span>{result.label}</span>
                    </label>
                  ))}
                </fieldset>
              ) : null}
              {selectedLocation ? <p className="mt-3 text-sm text-emerald-700">Selected: {selectedLocation.label}</p> : null}
              <p className="mt-4 text-xs text-zinc-500">Search provided by Photon. Map data © OpenStreetMap contributors.</p>
            </form>

            <fieldset className="mt-5 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6">
              <legend className="px-1 font-semibold text-zinc-900">How will you travel?</legend>
              <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {TRANSPORTS.map((option) => (
                  <button key={option.id} type="button" aria-pressed={transportMode === option.id} onClick={() => setTransportMode(option.id)} className={`min-h-11 rounded-lg border px-3 py-2 text-sm font-medium ${transportMode === option.id ? "border-blue-500 bg-blue-50 text-blue-700" : "border-zinc-200 text-zinc-700 hover:border-zinc-300"}`}>
                    {option.label}
                  </button>
                ))}
              </div>
            </fieldset>

            {error ? <p role="alert" className="mt-5 rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p> : null}
            <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
              <Link href="/meetups/availability" className="rounded-lg border border-zinc-300 px-5 py-2.5 text-center text-sm font-medium text-zinc-700 hover:bg-white">← Back</Link>
              <button type="button" disabled={!selectedLocation} onClick={continueFlow} className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-zinc-300">Next: preferences →</button>
            </div>
          </>
        )}
      </main>
    </div>
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isGeocodeResponse(value: unknown): value is { results: GeocodedLocation[] } {
  return (
    isRecord(value) &&
    Array.isArray(value.results) &&
    value.results.every((result) =>
      isRecord(result) &&
      typeof result.label === "string" &&
      isRecord(result.coordinates) &&
      typeof result.coordinates.latitude === "number" &&
      typeof result.coordinates.longitude === "number",
    )
  );
}
