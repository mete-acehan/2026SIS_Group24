import type { Metadata } from "next";
import { connection } from "next/server";

import { CreateMeetupForm } from "./CreateMeetupForm";

const dashboardTimeZone = "Australia/Sydney";

export const metadata: Metadata = {
  title: "Create Meetup | CONVENE",
  description: "Set up a meetup and invite members to share their availability.",
};

export default async function CreateMeetupPage() {
  await connection();

  const currentDate = new Date();
  const fiveHoursLater = new Date(currentDate.getTime() + 5 * 60 * 60 * 1000);

  return (
    <CreateMeetupForm
      initialEarliestStart={toDatetimeLocalValue(currentDate)}
      initialLatestEnd={toDatetimeLocalValue(fiveHoursLater)}
    />
  );
}

function toDatetimeLocalValue(date: Date) {
  const parts = new Intl.DateTimeFormat("en-AU", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: dashboardTimeZone,
  }).formatToParts(date);
  const getPart = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";

  return `${getPart("year")}-${getPart("month")}-${getPart("day")}T${getPart("hour")}:${getPart("minute")}`;
}
