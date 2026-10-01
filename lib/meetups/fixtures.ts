import type { AvatarTone } from "@/types/dashboard";
import type { LocationInput } from "@/types/location";

export type MeetupMember = {
  id: string;
  name: string;
  initials: string;
  avatarTone: AvatarTone;
  location: LocationInput;
};

// Demo group until members' starting locations are stored in Supabase.
// Coordinates are included so the midpoint API works without a Mapbox token.
export const DEMO_MEETUP_MEMBERS: MeetupMember[] = [
  {
    id: "alex-chen",
    name: "Alex Chen",
    initials: "AC",
    avatarTone: "blue",
    location: { query: "Parramatta NSW", coordinates: { latitude: -33.815, longitude: 151.0011 } },
  },
  {
    id: "maya-patel",
    name: "Maya Patel",
    initials: "MP",
    avatarTone: "indigo",
    location: { query: "Chatswood NSW", coordinates: { latitude: -33.7969, longitude: 151.1832 } },
  },
  {
    id: "jordan-smith",
    name: "Jordan Smith",
    initials: "JS",
    avatarTone: "rose",
    location: { query: "Bondi Beach NSW", coordinates: { latitude: -33.8915, longitude: 151.2767 } },
  },
  {
    id: "sam-lee",
    name: "Sam Lee",
    initials: "SL",
    avatarTone: "green",
    location: { query: "Bankstown NSW", coordinates: { latitude: -33.9172, longitude: 151.0335 } },
  },
  {
    id: "priya-kumar",
    name: "Priya Kumar",
    initials: "PK",
    avatarTone: "amber",
    location: { query: "Hurstville NSW", coordinates: { latitude: -33.967, longitude: 151.102 } },
  },
  {
    id: "tom-wilson",
    name: "Tom Wilson",
    initials: "TW",
    avatarTone: "slate",
    location: { query: "Maroubra NSW", coordinates: { latitude: -33.95, longitude: 151.243 } },
  },
];
