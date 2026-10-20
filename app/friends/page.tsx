"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AppHeader } from "@/components/dashboard/AppHeader";

type Friend = { userId: string; username: string };
type RequestItem = Friend & { direction: "sent" | "received"; createdAt: string };

export default function FriendsPage() {
  const [username, setUsername] = useState("");
  const [friends, setFriends] = useState<Friend[]>([]);
  const [requests, setRequests] = useState<RequestItem[]>([]);
  const [searchResult, setSearchResult] = useState<{
    userId: string;
    username: string;
    relationship: string;
  } | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [removingFriendId, setRemovingFriendId] = useState<string | null>(null);
  const incomingRequests = requests.filter((request) => request.direction === "received");

  const refresh = useCallback(async () => {
    try {
      const friendsResponse = await fetch("/api/friends", { cache: "no-store" });
      const friendsPayload = await friendsResponse.json();
      if (!friendsResponse.ok) {
        throw new Error(friendsPayload.error ?? "Friends could not be loaded.");
      }
      setFriends(friendsPayload.friends);
      setRequests(friendsPayload.requests);
      setError("");
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Friends could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const initialLoad = window.setTimeout(() => void refresh(), 0);
    return () => window.clearTimeout(initialLoad);
  }, [refresh]);

  async function findUser(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setNotice("");
    setSearchResult(null);
    try {
      const response = await fetch(`/api/friends?username=${encodeURIComponent(username.trim())}`);
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "User lookup failed.");
      setSearchResult(payload.user);
      if (!payload.user) setNotice("No matching username found.");
    } catch (searchError) {
      setError(searchError instanceof Error ? searchError.message : "User lookup failed.");
    }
  }

  async function addFriend() {
    if (!searchResult) return;
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/friends", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: searchResult.username }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "Friend request could not be sent.");
      setNotice(`Friend request sent to @${searchResult.username}.`);
      setSearchResult({ ...searchResult, relationship: "request_sent" });
      await refresh();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Friend request could not be sent.");
    }
  }

  async function respond(userId: string, action: "accept" | "decline") {
    setError("");
    try {
      const response = await fetch("/api/friends/requests", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, action }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "Friend request could not be updated.");
      setNotice(action === "accept" ? "Friend request accepted." : "Friend request declined.");
      await refresh();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Friend request could not be updated.");
    }
  }

  async function unfriend(friend: Friend) {
    if (!window.confirm(`Remove @${friend.username} from your friends?`)) return;

    setError("");
    setNotice("");
    setRemovingFriendId(friend.userId);
    try {
      const response = await fetch(`/api/friends?userId=${encodeURIComponent(friend.userId)}`, {
        method: "DELETE",
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "Friend could not be removed.");
      setNotice(`@${friend.username} was removed from your friends.`);
      await refresh();
    } catch (removeError) {
      setError(removeError instanceof Error ? removeError.message : "Friend could not be removed.");
    } finally {
      setRemovingFriendId(null);
    }
  }

  return (
    <div className="min-h-screen bg-app-background text-ink">
      <AppHeader />
      <main className="mx-auto w-full max-w-4xl px-5 py-10 sm:px-8">
        <Link href="/" className="text-sm text-blue-700 underline">← Dashboard</Link>
        <h1 className="mt-4 text-3xl font-semibold">Friends</h1>
        <p className="mt-2 text-sm text-muted">Search by exact username and accept requests before inviting friends to meetings.</p>
        <form onSubmit={(event) => void findUser(event)} className="mt-6 flex gap-2 rounded-2xl border border-app-border bg-surface p-4">
          <label className="sr-only" htmlFor="friend-username">Exact username</label>
          <input id="friend-username" value={username} onChange={(event) => setUsername(event.target.value)} placeholder="Exact username" className="min-h-11 min-w-0 flex-1 rounded-lg border border-zinc-300 px-3" />
          <button className="rounded-lg bg-blue-600 px-4 text-sm font-medium text-white">Search</button>
        </form>
        {searchResult ? (
          <div className="mt-3 flex items-center justify-between rounded-xl border border-zinc-200 bg-white p-4">
            <span className="font-medium">@{searchResult.username}</span>
            {searchResult.relationship === "none" ? <button type="button" onClick={() => void addFriend()} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white">Add friend</button> : <span className="text-sm text-zinc-500">{searchResult.relationship.replaceAll("_", " ")}</span>}
          </div>
        ) : null}
        {notice ? <p role="status" className="mt-4 text-sm text-emerald-700">{notice}</p> : null}
        {error ? <p role="alert" className="mt-4 text-sm text-rose-700">{error}</p> : null}
        <section className="mt-8 rounded-2xl border border-zinc-200 bg-white p-5">
          <h2 className="font-semibold">
            Incoming requests
            {incomingRequests.length > 0 ? (
              <span className="ml-2 rounded-full bg-rose-100 px-2 py-0.5 text-xs font-semibold text-rose-700">
                {incomingRequests.length} new
              </span>
            ) : null}
          </h2>
          {incomingRequests.length === 0 ? <p className="mt-3 text-sm text-zinc-500">No incoming requests.</p> : null}
          <ul className="mt-3 divide-y divide-zinc-100">
            {incomingRequests.map((request) => (
              <li key={request.userId} className="flex items-center justify-between gap-3 py-3">
                <span>@{request.username}</span>
                <span className="flex gap-2">
                  <button type="button" onClick={() => void respond(request.userId, "accept")} className="rounded-lg bg-blue-600 px-3 py-2 text-sm text-white">Accept</button>
                  <button type="button" onClick={() => void respond(request.userId, "decline")} className="rounded-lg border border-zinc-300 px-3 py-2 text-sm">Decline</button>
                </span>
              </li>
            ))}
          </ul>
          <h2 className="mt-7 font-semibold">Your friends ({friends.length})</h2>
          {loading ? <p role="status" className="mt-3 text-sm text-zinc-500">Loading…</p> : null}
          {!loading && friends.length === 0 ? <p className="mt-3 text-sm text-zinc-500">No friends yet.</p> : null}
          <ul className="mt-3 divide-y divide-zinc-100">
            {friends.map((friend) => (
              <li key={friend.userId} className="flex items-center justify-between gap-3 py-3">
                <span className="text-sm font-medium">@{friend.username}</span>
                <button
                  type="button"
                  onClick={() => void unfriend(friend)}
                  disabled={removingFriendId !== null}
                  aria-label={`Unfriend @${friend.username}`}
                  className="rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-700 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {removingFriendId === friend.userId ? "Removing…" : "Unfriend"}
                </button>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  );
}
