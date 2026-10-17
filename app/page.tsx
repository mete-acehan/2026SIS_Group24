import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";

import { AppHeader } from "@/components/dashboard/AppHeader";
import { AccountMeetings } from "@/components/dashboard/AccountMeetings";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getAdminClient } from "@/lib/meetings/shared";

const dashboardTimeZone = "Australia/Sydney";

export default async function Home() {
  await connection();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) redirect("/login");
  const user = data.user;
  const profileResult = await getAdminClient()
    .from("account_profiles")
    .select("username")
    .eq("user_id", user.id)
    .maybeSingle();
  if (profileResult.error) throw new Error("Account profile could not be loaded.");
  if (!profileResult.data) redirect("/settings?setup=1");
  const username = profileResult.data.username;

  const currentDate = new Date();
  const formattedDate = new Intl.DateTimeFormat("en-AU", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: dashboardTimeZone,
  }).format(currentDate);
  const dateTime = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: dashboardTimeZone,
  }).format(currentDate);

  return (
    <div className="min-h-screen bg-app-background text-ink">
      <AppHeader currentUser={{
        firstName: username,
        fullName: username,
        initials: username.slice(0, 2).toUpperCase(),
      }} />

      <main className="mx-auto w-full max-w-7xl px-5 py-10 sm:px-8 sm:py-12 lg:px-12 lg:py-14">
        <section
          aria-labelledby="dashboard-heading"
          className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between"
        >
          <div>
            <h1
              id="dashboard-heading"
              className="text-3xl font-semibold tracking-[-0.025em] sm:text-[2rem]"
            >
              Good afternoon, {username}
            </h1>
            <time
              dateTime={dateTime}
              className="mt-2 block text-base font-medium text-muted"
            >
              {formattedDate}
            </time>
          </div>

          <Link
            href="/meetups/new"
            className="inline-flex min-h-12 w-fit items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-white shadow-sm outline-none transition-colors hover:bg-blue-700 focus-visible:ring-3 focus-visible:ring-primary/25 sm:text-base"
          >
            <span aria-hidden="true" className="text-2xl font-light leading-none">
              +
            </span>
            Create Meetup
          </Link>
        </section>

        <AccountMeetings />
      </main>
    </div>
  );
}
