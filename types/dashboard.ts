export type AvatarTone =
  | "blue"
  | "indigo"
  | "rose"
  | "green"
  | "amber"
  | "slate";

export type CategoryTone = "violet" | "blue" | "orange";

export type ParticipantResponse = "responded" | "awaiting";

export type DashboardUser = {
  firstName: string;
  fullName: string;
  initials: string;
};

export type DashboardParticipant = {
  id: string;
  name: string;
  initials: string;
  avatarTone: AvatarTone;
  response: ParticipantResponse;
};

export type UpcomingMeetup = {
  id: string;
  title: string;
  category: string;
  categoryTone: CategoryTone;
  dateLabel: string;
  daysRemaining: number;
  participants: DashboardParticipant[];
};

export type ConfirmedMeetup = {
  id: string;
  title: string;
};

export type DashboardFixture = {
  currentUser: DashboardUser;
  upcomingMeetups: UpcomingMeetup[];
  confirmedMeetups: ConfirmedMeetup[];
};

export type DashboardSummary = {
  activeMeetups: number;
  awaitingResponses: number;
  confirmedMeetups: number;
};
