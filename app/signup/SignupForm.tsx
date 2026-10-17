"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { GeocodedLocation } from "@/types/location";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import { isRecord } from "@/lib/meetings/shared";

export default function SignupForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<GeocodedLocation[]>([]);
  const [location, setLocation] = useState<GeocodedLocation | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function searchAddress() {
    if (!query.trim()) {
      setError("Enter your starting address or suburb.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/geocode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: query.trim(), limit: 5 }),
      });
      const payload: unknown = await response.json();
      if (
        !response.ok ||
        !isRecord(payload) ||
        !Array.isArray(payload.results) ||
        !payload.results.every((item) => isRecord(item) && typeof item.label === "string" && isRecord(item.coordinates))
      ) {
        throw new Error(isRecord(payload) && typeof payload.error === "string" ? payload.error : "Address search failed.");
      }
      const candidates = payload.results as GeocodedLocation[];
      setResults(candidates);
      setLocation(candidates[0] ?? null);
      if (candidates.length === 0) setError("No address found. Try a nearby suburb or landmark.");
    } catch (searchError) {
      setError(searchError instanceof Error ? searchError.message : "Address search failed.");
    } finally {
      setBusy(false);
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!location) {
      setError("Search for and select your starting address first.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const supabase = getSupabaseBrowserClient();
      const { data, error: signupError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { data: { username: username.trim().toLowerCase() } },
      });
      if (signupError) throw signupError;
      if (!data.session || !data.user) {
        throw new Error("Instant account creation is not enabled. Disable email confirmation in Supabase Auth settings, then try again.");
      }
      const profileResponse = await fetch("/api/account/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, startingLocation: location.coordinates }),
      });
      const profilePayload: unknown = await profileResponse.json();
      if (!profileResponse.ok) {
        await supabase.auth.signOut();
        throw new Error(isRecord(profilePayload) && typeof profilePayload.error === "string" ? profilePayload.error : "Account profile could not be saved.");
      }
      router.replace("/");
      router.refresh();
    } catch (signupError) {
      setError(signupError instanceof Error ? signupError.message : "Unable to create account.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-6 space-y-4">
      <label className="block text-sm font-medium text-zinc-800">
        Email
        <input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-zinc-300 px-3" />
      </label>
      <label className="block text-sm font-medium text-zinc-800">
        Username
        <input required minLength={3} maxLength={24} pattern="[A-Za-z0-9_]+" autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-zinc-300 px-3" />
        <span className="mt-1 block text-xs font-normal text-zinc-500">3–24 letters, numbers, or underscores. Friends can find you by exact username.</span>
      </label>
      <label className="block text-sm font-medium text-zinc-800">
        Password
        <input type="password" autoComplete="new-password" required minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-zinc-300 px-3" />
      </label>
      <section className="rounded-xl border border-zinc-200 p-4">
        <h2 className="text-sm font-semibold text-zinc-900">Starting address</h2>
        <p className="mt-1 text-xs text-zinc-500">Stored privately in your account; only the offset location is used on group maps.</p>
        <div className="mt-3 flex gap-2">
          <input value={query} maxLength={200} autoComplete="street-address" onChange={(event) => setQuery(event.target.value)} placeholder="Address, suburb, or landmark" className="min-h-11 min-w-0 flex-1 rounded-lg border border-zinc-300 px-3 text-sm" />
          <button type="button" disabled={busy} onClick={() => void searchAddress()} className="rounded-lg border border-zinc-300 px-3 text-sm font-medium disabled:opacity-60">Search</button>
        </div>
        {results.map((result) => (
          <label key={result.label} className="mt-2 flex cursor-pointer items-center gap-2 rounded-lg bg-zinc-50 p-2 text-sm">
            <input type="radio" checked={location === result} onChange={() => setLocation(result)} />
            {result.label}
          </label>
        ))}
        {location ? <p className="mt-2 text-xs text-emerald-700">Selected: {location.label}</p> : null}
      </section>
      {error ? <p role="alert" className="text-sm text-rose-700">{error}</p> : null}
      <button disabled={busy} className="min-h-11 w-full rounded-lg bg-blue-600 px-4 font-medium text-white disabled:opacity-60">{busy ? "Creating account…" : "Create account"}</button>
    </form>
  );
}
