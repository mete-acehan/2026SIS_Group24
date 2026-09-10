import { connection } from "next/server";

import { AppHeader } from "@/components/dashboard/AppHeader";
import { MemberFlowCta } from "@/components/dashboard/MemberFlowCta";
import { MeetupCard } from "@/components/dashboard/MeetupCard";
import { SummaryCard } from "@/components/dashboard/SummaryCard";
import {
  dashboardFixture,
  getDashboardSummary,
} from "@/lib/dashboard/fixtures";

const dashboardTimeZone = "Australia/Sydney";

export default async function Home() {
  await connection();

  const currentDate = new Date();
  const summary = getDashboardSummary(dashboardFixture);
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
      <AppHeader currentUser={dashboardFixture.currentUser} />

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
              Good afternoon, {dashboardFixture.currentUser.firstName}
            </h1>
            <time
              dateTime={dateTime}
              className="mt-2 block text-base font-medium text-muted"
            >
              {formattedDate}
            </time>
          </div>

          <button
            type="button"
            aria-disabled="true"
            aria-describedby="create-meetup-status"
            className="inline-flex min-h-12 w-fit cursor-not-allowed items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-white shadow-sm outline-none focus-visible:ring-3 focus-visible:ring-primary/25 sm:text-base"
          >
            <span aria-hidden="true" className="text-2xl font-light leading-none">
              +
            </span>
            Create Meetup
            <span id="create-meetup-status" className="sr-only">
              Coming soon
            </span>
          </button>
        </section>

        <section aria-labelledby="summary-heading" className="mt-12">
          <h2 id="summary-heading" className="sr-only">
            Meetup summary
          </h2>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            <SummaryCard
              value={summary.activeMeetups}
              label="Active meetups"
              supportingText="This month"
            />
            <SummaryCard
              value={summary.awaitingResponses}
              label="Awaiting responses"
              supportingText="Across all meetups"
            />
            <SummaryCard
              value={summary.confirmedMeetups}
              label="Meetups confirmed"
              supportingText="All time"
            />
          </div>
        </section>

        <section aria-labelledby="upcoming-heading" className="mt-12">
          <div className="mb-5 flex items-baseline justify-between gap-4">
            <h2 id="upcoming-heading" className="text-lg font-semibold">
              Upcoming meetups
            </h2>
            <p className="text-sm font-medium text-subtle">
              {summary.activeMeetups} active
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {dashboardFixture.upcomingMeetups.map((meetup) => (
              <MeetupCard key={meetup.id} meetup={meetup} />
            ))}
          </div>
        </section>

        <MemberFlowCta />
      </main>
    </div>
  );
}
