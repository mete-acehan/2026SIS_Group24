import { AvatarStack } from "@/components/dashboard/AvatarStack";
import type { CategoryTone, UpcomingMeetup } from "@/types/dashboard";

const categoryStyles: Record<CategoryTone, string> = {
  violet: "bg-violet-50 text-violet-700",
  blue: "bg-blue-50 text-blue-700",
  orange: "bg-orange-50 text-orange-700",
};

type MeetupCardProps = {
  meetup: UpcomingMeetup;
};

export function MeetupCard({ meetup }: MeetupCardProps) {
  const respondedCount = meetup.participants.filter(
    (participant) => participant.response === "responded",
  ).length;
  const participantCount = meetup.participants.length;

  return (
    <article className="flex min-h-64 flex-col rounded-2xl border border-app-border bg-surface p-6">
      <div className="flex items-start justify-between gap-4">
        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${categoryStyles[meetup.categoryTone]}`}
        >
          {meetup.category}
        </span>
        <span className="shrink-0 text-sm font-medium text-subtle">
          {meetup.daysRemaining}d left
        </span>
      </div>

      <div className="mt-5">
        <h3 className="text-xl font-semibold tracking-[-0.02em]">{meetup.title}</h3>
        <p className="mt-1 text-base font-medium text-muted">{meetup.dateLabel}</p>
      </div>

      <div className="mt-auto pt-8">
        <div className="flex items-end justify-between gap-4">
          <AvatarStack participants={meetup.participants} />
          <p className="text-right">
            <span className="block text-base font-semibold tabular-nums text-[#33415b]">
              {respondedCount}/{participantCount}
            </span>
            <span className="block text-sm font-medium text-subtle">responded</span>
          </p>
        </div>
        <progress
          className="response-progress mt-5"
          value={respondedCount}
          max={participantCount}
          aria-label={`${respondedCount} of ${participantCount} participants responded to ${meetup.title}`}
        />
      </div>
    </article>
  );
}
