"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AppHeader } from "@/components/dashboard/AppHeader";
import type { GeocodedLocation } from "@/types/location";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export default function SettingsPage() {
  const [username, setUsername] = useState("");
  const [profileIncomplete, setProfileIncomplete] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<GeocodedLocation[]>([]);
  const [selected, setSelected] = useState<GeocodedLocation | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    void fetch("/api/account/profile", { cache: "no-store" })
      .then(async (response) => {
        const payload: unknown = await response.json();
        if (!response.ok) {
          throw new Error(isRecord(payload) && typeof payload.error === "string" ? payload.error : "Account settings could not be loaded.");
        }
        if (!isRecord(payload) || !("profile" in payload)) throw new Error("Account settings response was invalid.");
        if (!payload.profile) {
          setProfileIncomplete(true);
          return;
        }
        if (
          !isRecord(payload.profile) ||
          typeof payload.profile.username !== "string" ||
          !isRecord(payload.profile.startingLocation) ||
          typeof payload.profile.startingLocation.latitude !== "number" ||
          typeof payload.profile.startingLocation.longitude !== "number"
        ) {
          throw new Error("Account profile response was invalid.");
        }
        if (active) {
          setUsername(payload.profile.username);
          setSelected({
            label: "Current starting location",
            coordinates: {
              latitude: payload.profile.startingLocation.latitude,
              longitude: payload.profile.startingLocation.longitude,
            },
          });
        }
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Account settings could not be loaded.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function search(event: React.FormEvent) {
    event.preventDefault();
    if (!query.trim()) {
      setError("Enter an address, suburb, or landmark.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/geocode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: query.trim(), limit: 5 }),
      });
      const payload: unknown = await response.json();
      if (!response.ok || !isRecord(payload) || !Array.isArray(payload.results)) {
        throw new Error(isRecord(payload) && typeof payload.error === "string" ? payload.error : "Address search failed.");
      }
      const found = payload.results.flatMap((result) =>
        isRecord(result) &&
        typeof result.label === "string" &&
        isRecord(result.coordinates) &&
        typeof result.coordinates.latitude === "number" &&
        typeof result.coordinates.longitude === "number"
          ? [{ label: result.label, coordinates: { latitude: result.coordinates.latitude, longitude: result.coordinates.longitude } }]
          : [],
      );
      setResults(found);
      setSelected(found[0] ?? null);
      if (found.length === 0) setError("No address found. Try a nearby suburb or landmark.");
    } catch (searchError) {
      setError(searchError instanceof Error ? searchError.message : "Address search failed.");
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    if (!selected) {
      setError("Search for and select a starting address.");
      return;
    }
    if (profileIncomplete && !/^[a-z0-9_]{3,24}$/i.test(username.trim())) {
      setError("Username must be 3–24 characters using letters, numbers, and underscores.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/account/profile", {
        method: profileIncomplete ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          startingLocation: selected.coordinates,
          ...(profileIncomplete ? { username: username.trim().toLowerCase() } : {}),
        }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        throw new Error(isRecord(payload) && typeof payload.error === "string" ? payload.error : "Starting address could not be saved.");
      }
      setProfileIncomplete(false);
      setNotice("Your private starting location has been updated.");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Starting address could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-app-background text-ink">
      <AppHeader currentUser={{ firstName: username || "Account", fullName: username || "Account", initials: (username || "Account").slice(0, 2).toUpperCase() }} />
      <main className="mx-auto w-full max-w-2xl px-5 py-10 sm:px-8">
        <Link href="/" className="text-sm text-blue-700 underline">← Dashboard</Link>
        <h1 className="mt-4 text-3xl font-semibold">Account settings</h1>
        {loading ? <p role="status" className="mt-5">Loading account…</p> : null}
        {!loading ? (
          <section className="mt-6 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6">
            {profileIncomplete ? (
              <label htmlFor="profile-username" className="block text-sm font-semibold text-zinc-900">
                Finish setting up your account
                <input id="profile-username" required minLength={3} maxLength={24} pattern="[A-Za-z0-9_]+" autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} placeholder="Username" className="mt-2 min-h-11 w-full rounded-lg border border-zinc-300 px-3 font-normal" />
              </label>
            ) : (
              <>
                <p className="text-sm text-zinc-500">Username</p>
                <p className="mt-1 font-semibold text-zinc-900">@{username}</p>
              </>
            )}
            <form onSubmit={(event) => void search(event)} className="mt-6">
              <label htmlFor="new-address" className="block text-sm font-semibold text-zinc-900">Starting address</label>
              <p className="mt-1 text-sm text-zinc-500">Kept private. Group maps and recommendations only use an offset point.</p>
              <div className="mt-3 flex gap-2">
                <input id="new-address" value={query} maxLength={200} autoComplete="street-address" onChange={(event) => setQuery(event.target.value)} placeholder="Address, suburb, or landmark" className="min-h-11 min-w-0 flex-1 rounded-lg border border-zinc-300 px-3" />
                <button type="submit" disabled={busy} className="rounded-lg border border-zinc-300 px-4 text-sm font-medium disabled:opacity-60">{busy ? "Searching…" : "Search"}</button>
              </div>
            </form>
            {results.map((result) => (
              <label key={result.label} className="mt-2 flex cursor-pointer items-center gap-3 rounded-lg border border-zinc-200 p-3 text-sm">
                <input type="radio" name="starting-location" checked={selected === result} onChange={() => setSelected(result)} />
                {result.label}
              </label>
            ))}
            {selected ? <p className="mt-3 text-sm text-emerald-700">Selected: {selected.label}</p> : null}
            <button type="button" onClick={() => void save()} disabled={busy || results.length === 0} className="mt-5 min-h-11 rounded-lg bg-blue-600 px-5 text-sm font-medium text-white disabled:opacity-60">{profileIncomplete ? "Finish account setup" : "Save starting address"}</button>
          </section>
        ) : null}
        {error ? <p role="alert" className="mt-4 text-sm text-rose-700">{error}</p> : null}
        {notice ? <p role="status" className="mt-4 text-sm text-emerald-700">{notice}</p> : null}
      </main>
    </div>
  );
}
