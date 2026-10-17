"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import type { DashboardUser } from "@/types/dashboard";

type AppHeaderProps = {
  currentUser: DashboardUser;
};

export function AppHeader({ currentUser }: AppHeaderProps) {
  const router = useRouter();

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
    <header className="border-b border-app-border bg-surface">
      <div className="mx-auto flex h-[4.5rem] w-full max-w-[1536px] items-center justify-between px-5 sm:px-8 lg:px-12">
        <div className="flex items-center gap-3" aria-label="CONVENE home">
          <span
            aria-hidden="true"
            className="grid size-9 grid-cols-2 place-content-center gap-1 rounded-[0.65rem] bg-primary shadow-sm"
          >
            <span className="size-1.5 rounded-full bg-white" />
            <span className="size-1.5 rounded-full bg-white/80" />
            <span className="size-1.5 rounded-full bg-white/80" />
            <span className="size-1.5 rounded-full bg-white" />
          </span>
          <span className="text-base font-bold tracking-[-0.02em]">CONVENE</span>
        </div>

        <nav aria-label="Account" className="flex items-center gap-3">
          <Link href="/friends" className="text-sm font-medium text-muted hover:text-ink">Friends</Link>
          <Link href="/settings" className="text-sm font-medium text-muted hover:text-ink">Settings</Link>
          <span
            aria-label={`Current user: ${currentUser.fullName}`}
            className="grid size-10 place-items-center rounded-full bg-blue-100 text-sm font-semibold text-primary"
            title={currentUser.fullName}
          >
            {currentUser.initials}
          </span>
          <button type="button" onClick={() => void signOut()} className="text-sm font-medium text-muted hover:text-ink">Sign out</button>
        </nav>
      </div>
    </header>
  );
}
