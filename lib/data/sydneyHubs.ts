import type { Coordinates } from "../../types/location";

export type MeetingHub = {
  id: string;
  name: string;
  coordinates: Coordinates;
};

// Major Sydney transport interchanges used as candidate meeting points.
// Coordinates are approximate station locations.
export const SYDNEY_HUBS: MeetingHub[] = [
  { id: "central", name: "Central Station", coordinates: { latitude: -33.8832, longitude: 151.2063 } },
  { id: "town-hall", name: "Town Hall", coordinates: { latitude: -33.8731, longitude: 151.2066 } },
  { id: "wynyard", name: "Wynyard", coordinates: { latitude: -33.8659, longitude: 151.2058 } },
  { id: "circular-quay", name: "Circular Quay", coordinates: { latitude: -33.8611, longitude: 151.2108 } },
  { id: "martin-place", name: "Martin Place", coordinates: { latitude: -33.868, longitude: 151.2115 } },
  { id: "barangaroo", name: "Barangaroo", coordinates: { latitude: -33.8614, longitude: 151.2015 } },
  { id: "kings-cross", name: "Kings Cross", coordinates: { latitude: -33.8752, longitude: 151.2226 } },
  { id: "redfern", name: "Redfern", coordinates: { latitude: -33.8917, longitude: 151.1986 } },
  { id: "waterloo", name: "Waterloo", coordinates: { latitude: -33.899, longitude: 151.2063 } },
  { id: "green-square", name: "Green Square", coordinates: { latitude: -33.9055, longitude: 151.2034 } },
  { id: "mascot", name: "Mascot", coordinates: { latitude: -33.923, longitude: 151.1878 } },
  { id: "newtown", name: "Newtown", coordinates: { latitude: -33.8978, longitude: 151.1793 } },
  { id: "sydenham", name: "Sydenham", coordinates: { latitude: -33.915, longitude: 151.1677 } },
  { id: "marrickville", name: "Marrickville", coordinates: { latitude: -33.9139, longitude: 151.155 } },
  { id: "wolli-creek", name: "Wolli Creek", coordinates: { latitude: -33.9285, longitude: 151.153 } },
  { id: "bondi-junction", name: "Bondi Junction", coordinates: { latitude: -33.8915, longitude: 151.2478 } },
  { id: "north-sydney", name: "North Sydney", coordinates: { latitude: -33.8404, longitude: 151.2073 } },
  { id: "crows-nest", name: "Crows Nest", coordinates: { latitude: -33.8262, longitude: 151.2016 } },
  { id: "st-leonards", name: "St Leonards", coordinates: { latitude: -33.8233, longitude: 151.195 } },
  { id: "chatswood", name: "Chatswood", coordinates: { latitude: -33.7969, longitude: 151.1808 } },
  { id: "gordon", name: "Gordon", coordinates: { latitude: -33.7562, longitude: 151.1541 } },
  { id: "macquarie-university", name: "Macquarie University", coordinates: { latitude: -33.7755, longitude: 151.1157 } },
  { id: "epping", name: "Epping", coordinates: { latitude: -33.7727, longitude: 151.0823 } },
  { id: "hornsby", name: "Hornsby", coordinates: { latitude: -33.7029, longitude: 151.099 } },
  { id: "manly", name: "Manly Wharf", coordinates: { latitude: -33.8001, longitude: 151.2843 } },
  { id: "ashfield", name: "Ashfield", coordinates: { latitude: -33.888, longitude: 151.1255 } },
  { id: "burwood", name: "Burwood", coordinates: { latitude: -33.877, longitude: 151.1036 } },
  { id: "strathfield", name: "Strathfield", coordinates: { latitude: -33.8718, longitude: 151.0943 } },
  { id: "rhodes", name: "Rhodes", coordinates: { latitude: -33.8303, longitude: 151.0874 } },
  { id: "olympic-park", name: "Olympic Park", coordinates: { latitude: -33.8471, longitude: 151.0687 } },
  { id: "lidcombe", name: "Lidcombe", coordinates: { latitude: -33.8644, longitude: 151.0472 } },
  { id: "auburn", name: "Auburn", coordinates: { latitude: -33.8493, longitude: 151.0331 } },
  { id: "granville", name: "Granville", coordinates: { latitude: -33.8326, longitude: 151.0118 } },
  { id: "parramatta", name: "Parramatta", coordinates: { latitude: -33.8174, longitude: 151.0047 } },
  { id: "westmead", name: "Westmead", coordinates: { latitude: -33.8077, longitude: 150.9876 } },
  { id: "castle-hill", name: "Castle Hill", coordinates: { latitude: -33.7311, longitude: 151.0042 } },
  { id: "norwest", name: "Norwest", coordinates: { latitude: -33.7323, longitude: 150.962 } },
  { id: "blacktown", name: "Blacktown", coordinates: { latitude: -33.7688, longitude: 150.9061 } },
  { id: "penrith", name: "Penrith", coordinates: { latitude: -33.7506, longitude: 150.6944 } },
  { id: "campsie", name: "Campsie", coordinates: { latitude: -33.9101, longitude: 151.1033 } },
  { id: "bankstown", name: "Bankstown", coordinates: { latitude: -33.9175, longitude: 151.0346 } },
  { id: "cabramatta", name: "Cabramatta", coordinates: { latitude: -33.8946, longitude: 150.9375 } },
  { id: "liverpool", name: "Liverpool", coordinates: { latitude: -33.9248, longitude: 150.9268 } },
  { id: "glenfield", name: "Glenfield", coordinates: { latitude: -33.9715, longitude: 150.8927 } },
  { id: "campbelltown", name: "Campbelltown", coordinates: { latitude: -34.0633, longitude: 150.8146 } },
  { id: "kogarah", name: "Kogarah", coordinates: { latitude: -33.9631, longitude: 151.133 } },
  { id: "hurstville", name: "Hurstville", coordinates: { latitude: -33.9675, longitude: 151.1019 } },
  { id: "sutherland", name: "Sutherland", coordinates: { latitude: -34.0312, longitude: 151.0577 } },
  { id: "cronulla", name: "Cronulla", coordinates: { latitude: -34.057, longitude: 151.1528 } },
];
