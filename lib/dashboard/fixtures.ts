import type {
  DashboardFixture,
  DashboardParticipant,
  DashboardSummary,
} from "@/types/dashboard";

const participants: Record<string, Omit<DashboardParticipant, "response">> = {
  alex: {
    id: "alex-chen",
    name: "Alex Chen",
    initials: "AC",
    avatarTone: "blue",
  },
  maya: {
    id: "maya-foster",
    name: "Maya Foster",
    initials: "MF",
    avatarTone: "indigo",
  },
  jamie: {
    id: "jamie-singh",
    name: "Jamie Singh",
    initials: "JS",
    avatarTone: "rose",
  },
  sam: {
    id: "sam-lee",
    name: "Sam Lee",
    initials: "SL",
    avatarTone: "green",
  },
  noah: {
    id: "noah-williams",
    name: "Noah Williams",
    initials: "NW",
    avatarTone: "slate",
  },
  priya: {
    id: "priya-kapoor",
    name: "Priya Kapoor",
    initials: "PK",
    avatarTone: "amber",
  },
};

function withResponse(
  participant: Omit<DashboardParticipant, "response">,
  response: DashboardParticipant["response"],
): DashboardParticipant {
  return { ...participant, response };
}

export const dashboardFixture: DashboardFixture = {
  currentUser: {
    firstName: "Alex",
    fullName: "Alex Chen",
    initials: "AC",
  },
  upcomingMeetups: [
    {
      id: "cs-assignment-sprint",
      title: "CS Assignment Sprint",
      category: "Assignment Work",
      categoryTone: "violet",
      dateLabel: "Sep 1 – 5",
      daysRemaining: 2,
      participants: [
        withResponse(participants.alex, "responded"),
        withResponse(participants.maya, "responded"),
        withResponse(participants.jamie, "responded"),
        withResponse(participants.sam, "responded"),
        withResponse(participants.noah, "awaiting"),
        withResponse(participants.priya, "awaiting"),
      ],
    },
    {
      id: "psych-study-group",
      title: "Psych Study Group",
      category: "Group Study",
      categoryTone: "blue",
      dateLabel: "Sep 3 – 5",
      daysRemaining: 4,
      participants: [
        withResponse(participants.alex, "responded"),
        withResponse(participants.maya, "responded"),
        withResponse(participants.jamie, "awaiting"),
        withResponse(participants.sam, "awaiting"),
      ],
    },
    {
      id: "presentation-run-through",
      title: "Presentation Run-through",
      category: "Presentation Practice",
      categoryTone: "orange",
      dateLabel: "Sep 8 – 10",
      daysRemaining: 7,
      participants: [
        withResponse(participants.alex, "awaiting"),
        withResponse(participants.maya, "awaiting"),
        withResponse(participants.jamie, "awaiting"),
        withResponse(participants.sam, "awaiting"),
        withResponse(participants.noah, "awaiting"),
      ],
    },
  ],
  confirmedMeetups: [
    { id: "library-planning", title: "Library Planning Session" },
    { id: "capstone-kickoff", title: "Capstone Kick-off" },
    { id: "design-review", title: "Design Review" },
    { id: "exam-revision", title: "Exam Revision" },
    { id: "research-check-in", title: "Research Check-in" },
    { id: "team-retrospective", title: "Team Retrospective" },
    { id: "prototype-testing", title: "Prototype Testing" },
    { id: "semester-wrap-up", title: "Semester Wrap-up" },
  ],
};

export function getDashboardSummary(data: DashboardFixture): DashboardSummary {
  const awaitingResponses = data.upcomingMeetups.reduce(
    (total, meetup) =>
      total +
      meetup.participants.filter((participant) => participant.response === "awaiting")
        .length,
    0,
  );

  return {
    activeMeetups: data.upcomingMeetups.length,
    awaitingResponses,
    confirmedMeetups: data.confirmedMeetups.length,
  };
}
