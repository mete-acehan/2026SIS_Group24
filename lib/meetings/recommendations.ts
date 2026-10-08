import { randomUUID } from "node:crypto";
import { requireRpcSuccess } from "./capabilities";
import type { Json } from "./database.types";
import {
  ApiError,
  getAdminClient,
  isRecord,
  isTransportMode,
  parsePreferences,
  type Coordinates,
  type MeetingPreferences,
  type TransportMode,
} from "./shared";
import { getTravelMatrix } from "./valhalla-matrix";

type Participant = {
  id: string;
  display_name: string;
  approximate_latitude: number;
  approximate_longitude: number;
  transport_mode: TransportMode;
  preferences: MeetingPreferences;
};

type Venue = {
  osmType: "node" | "way" | "relation";
  osmId: number;
  name: string;
  category: string;
  activityCategory: "coffee" | "food" | "activities" | "other";
  location: Coordinates;
  wheelchairAccessible: boolean | null;
  budgetFriendly: boolean | null;
  openingHours: string | null;
  tags: Record<string, Json | undefined>;
};

type Candidate = {
  id: string;
  venue: Venue;
  rank: number;
  fairnessScore: number;
  averageTravelMinutes: number;
  longestTravelMinutes: number;
  travelByMember: Array<{
    participantId: string;
    name: string;
    transportMode: TransportMode;
    durationMinutes: number;
    distanceMeters: number;
  }>;
  weightedTravelMinutes: number;
};

function distanceMeters(first: Coordinates, second: Coordinates): number {
  const radians = Math.PI / 180;
  const latitudeDelta = (second.latitude - first.latitude) * radians;
  const longitudeDelta = (second.longitude - first.longitude) * radians;
  const latitude1 = first.latitude * radians;
  const latitude2 = second.latitude * radians;
  const haversine =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(latitude1) * Math.cos(latitude2) * Math.sin(longitudeDelta / 2) ** 2;
  return 6_371_000 * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
}

function isOpenLate(venue: Venue): boolean {
  if (
    venue.tags["open_late"] === true ||
    venue.tags["open_late"] === "yes" ||
    venue.tags["opening_hours:late"] === "yes"
  ) {
    return true;
  }
  const hours = venue.openingHours?.toLowerCase() ?? "";
  return hours.includes("24/7") || /-(?:2[0-3]|00):[0-5]\d/.test(hours);
}

function venueMatchesPreferences(
  venue: Venue,
  preferences: MeetingPreferences,
): boolean {
  if (preferences.activityCategory && venue.activityCategory !== preferences.activityCategory) {
    return false;
  }
  if (preferences.wheelchairAccessible && venue.wheelchairAccessible !== true) return false;
  if (preferences.budgetFriendly && venue.budgetFriendly !== true) return false;
  if (preferences.openLate && !isOpenLate(venue)) return false;
  return true;
}

function isJson(value: unknown): value is Json {
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "boolean" ||
    (typeof value === "number" && Number.isFinite(value))
  ) {
    return true;
  }
  if (Array.isArray(value)) return value.every(isJson);
  return isRecord(value) && Object.values(value).every(isJson);
}

function normalizeVenue(value: unknown): Venue | null {
  if (!isRecord(value) || !isRecord(value.location) || !isRecord(value.tags)) return null;
  const tags = value.tags;
  const osmId =
    typeof value.osmId === "number"
      ? value.osmId
      : typeof value.osmId === "string"
        ? Number(value.osmId)
        : Number.NaN;
  const category =
    typeof value.category === "string" && value.category.length > 0
      ? value.category
      : ["amenity", "shop", "leisure", "tourism", "historic", "craft"]
          .map((key) => tags[key])
          .find(
            (tag): tag is string => typeof tag === "string" && tag.length > 0,
          );
  if (
    (value.osmType !== "node" &&
      value.osmType !== "way" &&
      value.osmType !== "relation") ||
    !Number.isSafeInteger(osmId) ||
    typeof value.name !== "string" ||
    category === undefined ||
    (value.activityCategory !== "coffee" &&
      value.activityCategory !== "food" &&
      value.activityCategory !== "activities" &&
      value.activityCategory !== "other") ||
    typeof value.location.latitude !== "number" ||
    typeof value.location.longitude !== "number"
  ) {
    return null;
  }
  return {
    osmType: value.osmType,
    osmId,
    name: value.name,
    category,
    activityCategory: value.activityCategory,
    location: {
      latitude: value.location.latitude,
      longitude: value.location.longitude,
    },
    wheelchairAccessible:
      typeof value.wheelchairAccessible === "boolean" ? value.wheelchairAccessible : null,
    budgetFriendly: typeof value.budgetFriendly === "boolean" ? value.budgetFriendly : null,
    openingHours: typeof value.openingHours === "string" ? value.openingHours : null,
    tags: Object.fromEntries(
      Object.entries(value.tags).flatMap(([key, tag]) =>
        isJson(tag) ? [[key, tag]] : [],
      ),
    ),
  };
}

export async function buildRecommendations(meetingId: string): Promise<Candidate[]> {
  const admin = getAdminClient();
  const [meetingResult, participantsResult] = await Promise.all([
    admin
      .from("meetings")
      .select("status, preferences, max_travel_minutes")
      .eq("id", meetingId)
      .maybeSingle(),
    admin
      .from("meeting_participants")
      .select(
        "id, display_name, approximate_latitude, approximate_longitude, transport_mode, preferences",
      )
      .eq("meeting_id", meetingId)
      .eq("status", "responded"),
  ]);

  if (meetingResult.error || participantsResult.error) {
    throw new Error("Supabase database request failed.");
  }
  if (!meetingResult.data) throw new ApiError("Meeting not found.", 404);
  if (meetingResult.data.status === "finalized" || meetingResult.data.status === "cancelled") {
    throw new ApiError("This meeting can no longer be changed.", 409);
  }

  const participants: Participant[] = (participantsResult.data ?? []).map((participant) => {
    const latitude = participant.approximate_latitude;
    const longitude = participant.approximate_longitude;
    const preferences = parsePreferences(participant.preferences);
    if (
      latitude === null ||
      longitude === null ||
      !isTransportMode(participant.transport_mode) ||
      preferences === null
    ) {
      throw new Error("A responded participant has invalid location or preference data.");
    }
    return {
      id: participant.id,
      display_name: participant.display_name,
      approximate_latitude: latitude,
      approximate_longitude: longitude,
      transport_mode: participant.transport_mode,
      preferences,
    };
  });
  if (participants.length < 2) {
    throw new ApiError("At least two members must respond before recommendations are generated.", 422);
  }

  const locations = participants.map((participant) => ({
    latitude: participant.approximate_latitude,
    longitude: participant.approximate_longitude,
  }));
  const centroid = {
    latitude: locations.reduce((sum, location) => sum + location.latitude, 0) / locations.length,
    longitude: locations.reduce((sum, location) => sum + location.longitude, 0) / locations.length,
  };
  const latitudeMargin = 0.25;
  const longitudeMargin = Math.min(2.5, latitudeMargin / Math.max(0.15, Math.cos((centroid.latitude * Math.PI) / 180)));
  const minLatitude = Math.max(-90, Math.min(...locations.map((location) => location.latitude)) - latitudeMargin);
  const maxLatitude = Math.min(90, Math.max(...locations.map((location) => location.latitude)) + latitudeMargin);
  const minLongitude = Math.max(-180, Math.min(...locations.map((location) => location.longitude)) - longitudeMargin);
  const maxLongitude = Math.min(180, Math.max(...locations.map((location) => location.longitude)) + longitudeMargin);
  const venueResult = await admin.rpc("nearby_osm_venues", {
    p_center_latitude: centroid.latitude,
    p_center_longitude: centroid.longitude,
    p_min_latitude: minLatitude,
    p_max_latitude: maxLatitude,
    p_min_longitude: minLongitude,
    p_max_longitude: maxLongitude,
    p_limit: 1000,
  });

  if (venueResult.error) throw new Error("Supabase database request failed.");

  const sharedPreferences = parsePreferences(meetingResult.data.preferences);
  if (!sharedPreferences) throw new Error("Meeting preferences are invalid.");
  const preferences: MeetingPreferences = {
    activityCategory:
      sharedPreferences.activityCategory ??
      participants.find((participant) => participant.preferences.activityCategory)
        ?.preferences.activityCategory,
    wheelchairAccessible:
      sharedPreferences.wheelchairAccessible ||
      participants.some((participant) => participant.preferences.wheelchairAccessible),
    budgetFriendly:
      sharedPreferences.budgetFriendly ||
      participants.some((participant) => participant.preferences.budgetFriendly),
    openLate:
      sharedPreferences.openLate ||
      participants.some((participant) => participant.preferences.openLate),
  };
  const venueRows = venueResult.data ?? [];
  const normalizedVenues = venueRows.map(normalizeVenue);
  if (normalizedVenues.some((venue) => venue === null)) {
    throw new Error("Supabase returned an invalid OSM venue record.");
  }
  const venues = normalizedVenues
    .filter((venue): venue is Venue => venue !== null)
    .filter((venue) => venueMatchesPreferences(venue, preferences))
    .sort(
      (first, second) =>
        distanceMeters(centroid, first.location) - distanceMeters(centroid, second.location),
    )
    .slice(0, 24);

  if (venues.length === 0) {
    throw new ApiError("No nearby venues match this group's preferences.", 422);
  }

  const groupedParticipants = new Map<TransportMode, Participant[]>();
  for (const participant of participants) {
    const group = groupedParticipants.get(participant.transport_mode) ?? [];
    group.push(participant);
    groupedParticipants.set(participant.transport_mode, group);
  }

  const matrices = await Promise.all(
    [...groupedParticipants].map(async ([mode, group]) => ({
      mode,
      participants: group,
      matrix: await getTravelMatrix(
        group.map((participant) => ({
          latitude: participant.approximate_latitude,
          longitude: participant.approximate_longitude,
        })),
        venues.map((venue) => venue.location),
        mode,
      ),
    })),
  );

  const candidates: Candidate[] = [];
  for (const [venueIndex, venue] of venues.entries()) {
    const travelByMember: Candidate["travelByMember"] = [];
    let reachable = true;
    for (const group of matrices) {
      for (const [participantIndex, participant] of group.participants.entries()) {
        const leg = group.matrix[participantIndex][venueIndex];
        if (!leg) {
          reachable = false;
          break;
        }
        travelByMember.push({
          participantId: participant.id,
          name: participant.display_name,
          transportMode: participant.transport_mode,
          durationMinutes: Math.round(leg.durationMinutes),
          distanceMeters: Math.round(leg.distanceMeters),
        });
      }
      if (!reachable) break;
    }
    if (!reachable || travelByMember.length !== participants.length) continue;

    const durations = travelByMember.map((travel) => travel.durationMinutes);
    const averageTravelMinutes = durations.reduce((sum, time) => sum + time, 0) / durations.length;
    const longestTravelMinutes = Math.max(...durations);
    if (
      meetingResult.data.max_travel_minutes !== null &&
      longestTravelMinutes > meetingResult.data.max_travel_minutes
    ) {
      continue;
    }
    const weightedTravelMinutes = longestTravelMinutes * 0.65 + averageTravelMinutes * 0.35;
    candidates.push({
      id: randomUUID(),
      venue,
      rank: 0,
      fairnessScore: Math.round((100 / (1 + weightedTravelMinutes / 60)) * 10) / 10,
      averageTravelMinutes: Math.round(averageTravelMinutes * 10) / 10,
      longestTravelMinutes,
      travelByMember,
      weightedTravelMinutes,
    });
  }

  candidates.sort(
    (first, second) => first.weightedTravelMinutes - second.weightedTravelMinutes,
  );
  const ranked = candidates.slice(0, 12).map((candidate, index) => ({
    ...candidate,
    rank: index + 1,
  }));
  if (ranked.length === 0) {
    throw new ApiError("No nearby venue is reachable within the group's travel limit.", 422);
  }

  const result = await admin.rpc("replace_meeting_candidates", {
    p_meeting_id: meetingId,
    p_candidates: ranked.map((candidate) => ({
      id: candidate.id,
      venue_osm_type: candidate.venue.osmType,
      venue_osm_id: candidate.venue.osmId,
      venue: candidate.venue,
      rank: candidate.rank,
      fairness_score: candidate.fairnessScore,
      average_travel_minutes: candidate.averageTravelMinutes,
      longest_travel_minutes: candidate.longestTravelMinutes,
      travel_by_member: candidate.travelByMember,
    })),
  });
  requireRpcSuccess(result);
  return ranked;
}
