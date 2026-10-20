"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Brand } from "@/components/Brand";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";

const FLOW_STEPS = ["Availability", "Location & Transport", "Preferences"];

type AppHeaderProps = {
  backHref?: string;
  flowStep?: 1 | 2 | 3;
};

type ProfileState =
  | { status: "loading" }
  | { status: "signed-out" }
  | { status: "incomplete" }
  | { status: "ready"; username: string }
  | { status: "error" };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function AppHeader({ backHref, flowStep }: AppHeaderProps) {
  const router = useRouter();
  const [profile, setProfile] = useState<ProfileState>({ status: "loading" });
  const [incomingFriendRequests, setIncomingFriendRequests] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    void fetch("/api/account/profile", { cache: "no-store" })
      .then(async (response) => {
        if (response.status === 401) {
          if (active) setProfile({ status: "signed-out" });
          return;
        }
        const payload: unknown = await response.json();
        if (!response.ok) {
          throw new Error(
            isRecord(payload) && typeof payload.error === "string"
              ? payload.error
              : "Account profile could not be loaded.",
          );
        }
        if (!isRecord(payload) || !("profile" in payload)) {
          throw new Error("Account profile response was invalid.");
        }
        if (payload.profile === null) {
          if (active) setProfile({ status: "incomplete" });
          return;
        }
        if (!isRecord(payload.profile) || typeof payload.profile.username !== "string") {
          throw new Error("Account profile response was invalid.");
        }
        if (active) setProfile({ status: "ready", username: payload.profile.username });
      })
      .catch((error: unknown) => {
        console.error("Header account profile could not be loaded:", error);
        if (active) setProfile({ status: "error" });
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (profile.status !== "ready") return;

    let active = true;
    const loadIncomingRequests = async () => {
      try {
        const response = await fetch("/api/friends?summary=1", { cache: "no-store" });
        const payload: unknown = await response.json();
        if (
          !response.ok ||
          !isRecord(payload) ||
          typeof payload.incomingRequestCount !== "number" ||
          !Number.isInteger(payload.incomingRequestCount) ||
          payload.incomingRequestCount < 0
        ) {
          throw new Error("Incoming friend requests could not be loaded.");
        }
        if (active) setIncomingFriendRequests(payload.incomingRequestCount);
      } catch (error) {
        console.error("Incoming friend requests could not be loaded:", error);
      }
    };

    void loadIncomingRequests();
    const interval = window.setInterval(() => void loadIncomingRequests(), 30_000);
    window.addEventListener("focus", loadIncomingRequests);
    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener("focus", loadIncomingRequests);
    };
  }, [profile.status]);

  async function signOut() {
    const { error } = await getSupabaseBrowserClient().auth.signOut();
    if (error) {
      console.error("Sign out failed:", error.message);
      return;
    }
    router.replace("/login");
    router.refresh();
  }

  return (
    <header className="border-b border-zinc-200 bg-white">
      <div className="mx-auto flex h-20 w-full max-w-7xl items-center justify-between gap-3 px-5 sm:gap-5 sm:px-8">
        <Link href="/" aria-label="Convene dashboard" className="shrink-0 rounded-lg focus-visible:outline-3 focus-visible:outline-blue-600/25">
          <Brand compact />
        </Link>

        <nav aria-label="Account" className="flex min-w-0 items-center gap-2 sm:gap-4">
          {backHref ? (
            <Link href={backHref} className="shrink-0 text-sm text-zinc-500 hover:text-zinc-900">
              ← Back
            </Link>
          ) : null}
          <Link
            href="/friends"
            aria-label={`Friends${incomingFriendRequests ? `, ${incomingFriendRequests} incoming friend request${incomingFriendRequests === 1 ? "" : "s"}` : ""}`}
            title={incomingFriendRequests ? `${incomingFriendRequests} incoming friend request${incomingFriendRequests === 1 ? "" : "s"}` : "Friends"}
            className="relative grid size-9 shrink-0 place-items-center rounded-lg text-sm font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 sm:flex sm:size-auto sm:gap-1.5 sm:rounded-none sm:bg-transparent sm:p-0"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="size-5 sm:hidden">
              <path strokeLinecap="round" strokeLinejoin="round" d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m16 0v-2a4 4 0 0 0-3-3.87M14 3.13a4 4 0 0 1 0 7.75M14 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z" />
            </svg>
            <span className="hidden sm:inline">Friends</span>
            {incomingFriendRequests ? (
              <span className="absolute -right-1 -top-1 grid min-h-4 min-w-4 place-items-center rounded-full bg-rose-600 px-1 text-[10px] leading-4 text-white sm:static sm:min-h-5 sm:min-w-5 sm:text-xs">
                {incomingFriendRequests}
              </span>
            ) : null}
          </Link>
          <Link href="/settings" className="hidden text-sm font-medium text-zinc-600 hover:text-zinc-900 sm:inline">Settings</Link>
          {profile.status === "ready" ? (
            <>
              <Link
                href="/settings"
                aria-label={`Current account: ${profile.username}`}
                title={profile.username}
                className="grid size-10 shrink-0 place-items-center rounded-full bg-blue-100 text-sm font-semibold text-blue-700"
              >
                {profile.username.slice(0, 2).toUpperCase()}
              </Link>
              <span className="hidden max-w-32 truncate text-sm font-medium text-zinc-700 md:inline">
                @{profile.username}
              </span>
              <button type="button" onClick={() => void signOut()} className="shrink-0 text-sm font-medium text-zinc-600 hover:text-zinc-900">Sign out</button>
            </>
          ) : profile.status === "signed-out" ? (
            <Link href="/login" className="text-sm font-medium text-blue-700 hover:text-blue-900">Sign in</Link>
          ) : profile.status === "incomplete" ? (
            <Link href="/settings?setup=1" className="text-sm font-medium text-blue-700 hover:text-blue-900">Finish account setup</Link>
          ) : profile.status === "error" ? (
            <span role="status" className="text-xs text-rose-700">Account unavailable</span>
          ) : (
            <span aria-label="Loading account" className="size-10 animate-pulse rounded-full bg-zinc-100" />
          )}
        </nav>
      </div>
      {flowStep ? (
        <nav aria-label="Member submission progress" className="border-t border-zinc-100 bg-white">
          <ol className="mx-auto grid w-full max-w-3xl grid-cols-3 px-5 sm:px-8">
            {FLOW_STEPS.map((label, index) => {
              const step = index + 1;
              const active = step === flowStep;
              const complete = step < flowStep;
              return (
                <li
                  key={label}
                  aria-current={active ? "step" : undefined}
                  className={`border-b-2 px-2 py-3 text-center text-xs font-medium sm:text-sm ${
                    active
                      ? "border-blue-600 text-blue-700"
                      : complete
                        ? "border-blue-200 text-blue-600"
                        : "border-transparent text-zinc-400"
                  }`}
                >
                  <span className="hidden sm:inline">{step}. </span>{label}
                </li>
              );
            })}
          </ol>
        </nav>
      ) : null}
    </header>
  );
}
