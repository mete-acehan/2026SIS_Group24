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
          <Link href="/friends" className="hidden text-sm font-medium text-zinc-600 hover:text-zinc-900 sm:inline">Friends</Link>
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
