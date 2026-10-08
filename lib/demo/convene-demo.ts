import type {
  MeetupFlowState,
  PrototypeParticipant,
  Recommendation,
  ScoreFactor,
} from "@/types/prototype";

export const DEMO_PARTICIPANTS: PrototypeParticipant[] = [
  { id: "alex", name: "Alex Chen", initials: "AC", avatarClass: "bg-blue-100 text-blue-700", origin: "Newtown", coordinates: { latitude: -33.8978, longitude: 151.1794 }, status: "submitted" },
  { id: "maya", name: "Maya Patel", initials: "MP", avatarClass: "bg-indigo-100 text-indigo-700", origin: "UTS City Campus", coordinates: { latitude: -33.8832, longitude: 151.2005 }, status: "submitted" },
  { id: "jordan", name: "Jordan Smith", initials: "JS", avatarClass: "bg-rose-100 text-rose-700", origin: "Parramatta", coordinates: { latitude: -33.8173, longitude: 151.0047 }, status: "submitted" },
  { id: "sam", name: "Sam Lee", initials: "SL", avatarClass: "bg-emerald-100 text-emerald-700", origin: "Pyrmont", coordinates: { latitude: -33.8705, longitude: 151.1945 }, status: "submitted" },
  { id: "priya", name: "Priya Kumar", initials: "PK", avatarClass: "bg-amber-100 text-amber-700", origin: "Glebe", coordinates: { latitude: -33.8791, longitude: 151.1858 }, status: "waiting" },
  { id: "tom", name: "Tom Wilson", initials: "TW", avatarClass: "bg-red-100 text-red-700", origin: "Marrickville", coordinates: { latitude: -33.9112, longitude: 151.1555 }, status: "waiting" },
];

const SCORE_FACTORS: ScoreFactor[] = [
  { label: "Availability", weight: 30, description: "All six members can attend this time." },
  { label: "Travel fairness", weight: 25, description: "Travel is balanced across the group." },
  { label: "Venue suitability", weight: 25, description: "A quiet study space suited to the meetup." },
  { label: "Requirements", weight: 20, description: "Free, with Wi-Fi and power available." },
];

export const DEMO_RECOMMENDATIONS: Recommendation[] = [
  {
    id: "uts-library",
    rank: 1,
    name: "UTS Library",
    address: "Building 2, 61 Broadway, Ultimo NSW",
    dayLabel: "Tuesday",
    dateLabel: "15 April 2025",
    startTime: "4:30 PM",
    endTime: "6:30 PM",
    score: 92,
    averageTravelMinutes: 19,
    longestTravelMinutes: 31,
    availabilityLabel: "Everyone available",
    allAvailable: true,
    tags: ["Free", "Wi-Fi", "Study space", "Power outlets"],
    coordinates: { latitude: -33.8837, longitude: 151.1999 },
    journeys: [
      { participantId: "alex", origin: "Newtown", transport: "public-transport", minutes: 22 },
      { participantId: "maya", origin: "UTS City Campus", transport: "walking", minutes: 4 },
      { participantId: "jordan", origin: "Parramatta", transport: "public-transport", minutes: 31 },
      { participantId: "sam", origin: "Pyrmont", transport: "walking", minutes: 18 },
      { participantId: "priya", origin: "Glebe", transport: "cycling", minutes: 14 },
      { participantId: "tom", origin: "Marrickville", transport: "public-transport", minutes: 27 },
    ],
    scoreFactors: SCORE_FACTORS,
  },
  {
    id: "strathfield-library",
    rank: 2,
    name: "Strathfield Library",
    address: "65-67 Rochester Street, Homebush NSW",
    dayLabel: "Wednesday",
    dateLabel: "16 April 2025",
    startTime: "2:00 PM",
    endTime: "4:00 PM",
    score: 87,
    averageTravelMinutes: 28,
    longestTravelMinutes: 42,
    availabilityLabel: "5 of 6 available",
    allAvailable: false,
    tags: ["Free", "Wi-Fi", "Quiet"],
    coordinates: { latitude: -33.8665, longitude: 151.0817 },
    journeys: [
      { participantId: "alex", origin: "Newtown", transport: "public-transport", minutes: 25 },
      { participantId: "maya", origin: "UTS City Campus", transport: "public-transport", minutes: 31 },
      { participantId: "jordan", origin: "Parramatta", transport: "public-transport", minutes: 27 },
      { participantId: "sam", origin: "Pyrmont", transport: "public-transport", minutes: 35 },
      { participantId: "priya", origin: "Glebe", transport: "driving", minutes: 22 },
      { participantId: "tom", origin: "Marrickville", transport: "public-transport", minutes: 42 },
    ],
    scoreFactors: SCORE_FACTORS,
  },
  {
    id: "burwood-library",
    rank: 3,
    name: "Burwood Library",
    address: "2 Conder Street, Burwood NSW",
    dayLabel: "Thursday",
    dateLabel: "17 April 2025",
    startTime: "3:00 PM",
    endTime: "5:00 PM",
    score: 82,
    averageTravelMinutes: 31,
    longestTravelMinutes: 47,
    availabilityLabel: "4 of 6 available",
    allAvailable: false,
    tags: ["Free", "Wi-Fi"],
    coordinates: { latitude: -33.8762, longitude: 151.1040 },
    journeys: [
      { participantId: "alex", origin: "Newtown", transport: "public-transport", minutes: 31 },
      { participantId: "maya", origin: "UTS City Campus", transport: "public-transport", minutes: 36 },
      { participantId: "jordan", origin: "Parramatta", transport: "public-transport", minutes: 30 },
      { participantId: "sam", origin: "Pyrmont", transport: "public-transport", minutes: 41 },
      { participantId: "priya", origin: "Glebe", transport: "driving", minutes: 24 },
      { participantId: "tom", origin: "Marrickville", transport: "public-transport", minutes: 47 },
    ],
    scoreFactors: SCORE_FACTORS,
  },
];

export const DEMO_FIXTURE: MeetupFlowState = {
  draft: {
    name: "CS Assignment Sprint",
    purpose: "assignment-work",
    earliestStart: "2025-04-14T08:00",
    latestEnd: "2025-04-18T20:00",
    durationMinutes: 120,
  },
  organizerId: "alex",
  currentParticipantId: "alex",
  participants: DEMO_PARTICIPANTS,
  availabilityDays: [
    { id: "mon-14", weekday: "Mon", date: "14 Apr" },
    { id: "tue-15", weekday: "Tue", date: "15 Apr" },
    { id: "wed-16", weekday: "Wed", date: "16 Apr" },
    { id: "thu-17", weekday: "Thu", date: "17 Apr" },
    { id: "fri-18", weekday: "Fri", date: "18 Apr" },
  ],
  selectedAvailability: [
    "mon-14-16:00", "mon-14-17:00", "mon-14-18:00", "mon-14-19:00",
    "tue-15-15:00", "tue-15-16:00", "tue-15-17:00", "tue-15-18:00", "tue-15-19:00",
    "wed-16-14:00", "wed-16-15:00", "wed-16-16:00", "wed-16-17:00", "wed-16-18:00",
    "thu-17-15:00", "thu-17-16:00", "thu-17-17:00", "thu-17-18:00",
    "fri-18-13:00", "fri-18-14:00", "fri-18-15:00", "fri-18-16:00",
  ],
  locations: [
    { dayId: "tue-15", locationType: "campus", label: "UTS City Campus", transport: "walking" },
    { dayId: "wed-16", locationType: "home", label: "Newtown", transport: "public-transport" },
    { dayId: "thu-17", locationType: "campus", label: "UTS City Campus", transport: "public-transport" },
  ],
  preferences: {
    venueTypes: ["Library", "Study room"],
    requirements: ["Free or low cost", "Wi-Fi", "Power outlets", "Near public transport"],
    maxTravelMinutes: 30,
  },
  recommendations: DEMO_RECOMMENDATIONS,
  selectedRecommendationId: "uts-library",
  votes: { alex: "uts-library", maya: "uts-library", jordan: "uts-library", sam: "strathfield-library" },
  confirmedRecommendationId: null,
};

export function createDemoFixture(): MeetupFlowState {
  return structuredClone(DEMO_FIXTURE);
}
