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
import {
  getOpenMeetingStartTimes,
  isPublicMeetingVenue,
  venueActivityCategory,
  type VenueActivityCategory,
} from "./venue-hours";
import { getTravelMatrix, type MatrixLeg } from "./valhalla-matrix";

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
  scheduledStartsAt: string;
  availableParticipantIds: string[];
  fairnessScore: number;
  averageTravelMinutes: number;
  longestTravelMinutes: number;
  preferenceViolations: number;
  travelLimitViolations: number;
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

function countPreferenceViolations(
  venue: Venue,
  sharedPreferences: MeetingPreferences,
  participants: Participant[],
): number {
  let violations = 0;
  const categoryPreferences = [
    sharedPreferences.activityCategory,
    ...participants.map((participant) => participant.preferences.activityCategory),
  ];
  for (const category of categoryPreferences) {
    if (category !== undefined && venue.activityCategory !== category) violations += 1;
  }

  const booleanPreferences = [
    {
      requested: sharedPreferences.wheelchairAccessible,
      matches: venue.wheelchairAccessible === true,
    },
    {
      requested: sharedPreferences.budgetFriendly,
      matches: venue.budgetFriendly === true,
    },
    {
      requested: sharedPreferences.openLate,
      matches: isOpenLate(venue),
    },
    ...participants.flatMap((participant) => [
      {
        requested: participant.preferences.wheelchairAccessible,
        matches: venue.wheelchairAccessible === true,
      },
      {
        requested: participant.preferences.budgetFriendly,
        matches: venue.budgetFriendly === true,
      },
      {
        requested: participant.preferences.openLate,
        matches: isOpenLate(venue),
      },
    ]),
  ];
  violations += booleanPreferences.filter(
    ({ requested, matches }) => requested && !matches,
  ).length;
  return violations;
}

function selectDiverseVenues(
  venues: Array<{ venue: Venue; openStarts: Set<number> }>,
  preferredCategories: VenueActivityCategory[],
  limit: number,
): Array<{ venue: Venue; openStarts: Set<number> }> {
  const selected: Array<{ venue: Venue; openStarts: Set<number> }> = [];
  const selectedIds = new Set<string>();
  const categories = [...new Set(preferredCategories)].sort();

  while (selected.length < limit) {
    let addedInRound = false;
    for (const category of categories) {
      const match = venues.find(
        ({ venue }) =>
          venue.activityCategory === category &&
          !selectedIds.has(`${venue.osmType}/${venue.osmId}`),
      );
      if (!match) continue;
      selected.push(match);
      selectedIds.add(`${match.venue.osmType}/${match.venue.osmId}`);
      addedInRound = true;
      if (selected.length === limit) return selected;
    }
    if (!addedInRound) break;
  }

  for (const match of venues) {
    const id = `${match.venue.osmType}/${match.venue.osmId}`;
    if (selectedIds.has(id)) continue;
    selected.push(match);
    if (selected.length === limit) break;
  }
  return selected;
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
    activityCategory:
      venueActivityCategory(value.tags) ??
      (value.activityCategory as Venue["activityCategory"]),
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

export async function buildRecommendations(
  meetingId: string,
  includeUnknownOpeningHours = false,
): Promise<Candidate[]> {
  const admin = getAdminClient();
  const [meetingResult, participantsResult, availabilityResult] = await Promise.all([
    admin
      .from("meetings")
      .select(
        "status, preferences, max_travel_minutes, owner_user_id, duration_minutes, availability_starts_at, availability_ends_at",
      )
      .eq("id", meetingId)
      .maybeSingle(),
    admin
      .from("meeting_participants")
      .select(
        "id, display_name, approximate_latitude, approximate_longitude, transport_mode, preferences",
      )
      .eq("meeting_id", meetingId)
      .eq("status", "responded"),
    admin
      .from("meeting_availability")
      .select("participant_id, slot_starts_at")
      .eq("meeting_id", meetingId),
  ]);

  if (meetingResult.error || participantsResult.error || availabilityResult.error) {
    throw new Error("Supabase database request failed.");
  }
  if (!meetingResult.data) throw new ApiError("Meeting not found.", 404);
  if (meetingResult.data.status === "finalized" || meetingResult.data.status === "cancelled") {
    throw new ApiError("This meeting can no longer be changed.", 409);
  }
  const meetingDurationMinutes = meetingResult.data.duration_minutes;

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

  const availabilityByParticipant = new Map<string, Set<number>>();
  for (const slot of availabilityResult.data ?? []) {
    const slots = availabilityByParticipant.get(slot.participant_id) ?? new Set<number>();
    slots.add(Date.parse(slot.slot_starts_at));
    availabilityByParticipant.set(slot.participant_id, slots);
  }

  const durationBlocks = Math.ceil(meetingDurationMinutes / 30);
  const availabilityStart = Date.parse(meetingResult.data.availability_starts_at);
  const availabilityEnd = Date.parse(meetingResult.data.availability_ends_at);
  const possibleStarts = new Set<number>();
  for (const slots of availabilityByParticipant.values()) {
    for (const start of slots) {
      if (
        start >= availabilityStart &&
        start + meetingResult.data.duration_minutes * 60_000 <= availabilityEnd
      ) {
        possibleStarts.add(start);
      }
    }
  }

  const schedules = [...possibleStarts]
    .map((startsAt) => ({
      startsAt,
      availableParticipantIds: participants
        .filter((participant) => {
          const slots = availabilityByParticipant.get(participant.id);
          return (
            slots !== undefined &&
            Array.from({ length: durationBlocks }, (_, index) =>
              slots.has(startsAt + index * 30 * 60_000),
            ).every(Boolean)
          );
        })
        .map((participant) => participant.id),
    }))
    .filter((schedule) => schedule.availableParticipantIds.length >= 2)
    .sort(
      (first, second) =>
        second.availableParticipantIds.length - first.availableParticipantIds.length ||
        first.startsAt - second.startsAt,
    )
    .slice(0, 16);

  if (schedules.length === 0) {
    throw new ApiError(
      "No meeting times have at least two members available for the full duration.",
      422,
    );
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
  const venueRows = venueResult.data ?? [];
  const preferredCategories = [
    sharedPreferences.activityCategory,
    ...participants.map((participant) => participant.preferences.activityCategory),
  ].filter(
    (category): category is VenueActivityCategory => category !== undefined,
  );
  const normalizedVenues = venueRows.map(normalizeVenue);
  if (normalizedVenues.some((venue) => venue === null)) {
    throw new Error("Supabase returned an invalid OSM venue record.");
  }
  const venuesWithOpenSchedules = normalizedVenues
    .filter((venue): venue is Venue => venue !== null)
    .filter((venue) =>
      isPublicMeetingVenue({
        osmType: venue.osmType,
        osmId: venue.osmId,
        location: venue.location,
        openingHours: venue.openingHours,
        tags: venue.tags,
      }),
    )
    .map((venue) => ({
      venue,
      openStarts: getOpenMeetingStartTimes(
        venue,
        schedules.map((schedule) => schedule.startsAt),
        meetingDurationMinutes,
        includeUnknownOpeningHours,
      ),
    }))
    .filter(({ openStarts }) => openStarts.size > 0)
    .sort(
      (first, second) =>
        countPreferenceViolations(first.venue, sharedPreferences, participants) -
          countPreferenceViolations(second.venue, sharedPreferences, participants) ||
        distanceMeters(centroid, first.venue.location) -
          distanceMeters(centroid, second.venue.location) ||
        first.venue.osmType.localeCompare(second.venue.osmType) ||
        first.venue.osmId - second.venue.osmId,
    );
  const selectedVenueSchedules = selectDiverseVenues(
    venuesWithOpenSchedules,
    preferredCategories,
    24,
  );
  const venues = selectedVenueSchedules.map(({ venue }) => venue);
  const openStartsByVenue = new Map(
    selectedVenueSchedules.map(({ venue, openStarts }) => [venue, openStarts] as const),
  );

  if (venues.length === 0) {
    throw new ApiError(
      "No suitable public venue is known to be open during the group's available meeting times.",
      422,
    );
  }

  const groupedParticipants = new Map<TransportMode, Participant[]>();
  for (const participant of participants) {
    const group = groupedParticipants.get(participant.transport_mode) ?? [];
    group.push(participant);
    groupedParticipants.set(participant.transport_mode, group);
  }

  const standardMatrices = await Promise.all(
    [...groupedParticipants]
      .filter(([mode]) => mode !== "public_transport")
      .map(async ([mode, group]) => ({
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
  const legsByParticipant = new Map(
    standardMatrices.flatMap((group) =>
      group.participants.map((participant, index) => [
        participant.id,
        group.matrix[index],
      ] as const),
    ),
  );
  const transitLegsBySchedule = new Map<
    number,
    Map<string, Array<MatrixLeg | null>>
  >();
  const transitParticipants = groupedParticipants.get("public_transport") ?? [];
  let hasTransitSchedule = false;
  let hasTransitRoute = false;
  for (const schedule of schedules) {
    const attendees = new Set(schedule.availableParticipantIds);
    const group = transitParticipants.filter((participant) => attendees.has(participant.id));
    if (group.length === 0) continue;
    hasTransitSchedule = true;

    const matrix = await getTravelMatrix(
      group.map((participant) => ({
        latitude: participant.approximate_latitude,
        longitude: participant.approximate_longitude,
      })),
      venues.map((venue) => venue.location),
      "public_transport",
      schedule.startsAt,
    );
    hasTransitRoute ||= matrix.some((row) => row.some((leg) => leg !== null));
    transitLegsBySchedule.set(
      schedule.startsAt,
      new Map(group.map((participant, index) => [participant.id, matrix[index]])),
    );
  }
  if (hasTransitSchedule && !hasTransitRoute) {
    throw new ApiError(
      "No public-transport routes were found for the available meeting times. Check that Valhalla has transit-connected tiles and GTFS service for those dates.",
      422,
    );
  }

  const candidates: Candidate[] = [];
  for (const [venueIndex, venue] of venues.entries()) {
    for (const schedule of schedules) {
      if (!openStartsByVenue.get(venue)?.has(schedule.startsAt)) continue;
      const attendees = new Set(schedule.availableParticipantIds);
      const travelByMember: Candidate["travelByMember"] = [];
      let reachable = true;
      let travelLimitViolations = 0;
      for (const participant of participants) {
        if (!attendees.has(participant.id)) continue;
        const leg =
          participant.transport_mode === "public_transport"
            ? transitLegsBySchedule.get(schedule.startsAt)?.get(participant.id)?.[venueIndex]
            : legsByParticipant.get(participant.id)?.[venueIndex];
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
        const memberTravelLimit = participant.preferences.maxTravelMinutes;
        if (
          memberTravelLimit !== undefined &&
          memberTravelLimit !== null &&
          Math.round(leg.durationMinutes) > memberTravelLimit
        ) {
          travelLimitViolations += 1;
        }
      }
      if (!reachable || travelByMember.length !== attendees.size) continue;

      const durations = travelByMember.map((travel) => travel.durationMinutes);
      const averageTravelMinutes = durations.reduce((sum, time) => sum + time, 0) / durations.length;
      const longestTravelMinutes = Math.max(...durations);
      const legacyTravelLimit = meetingResult.data.owner_user_id === null
        ? meetingResult.data.max_travel_minutes
        : null;
      if (legacyTravelLimit !== null) {
        travelLimitViolations += participants.filter((participant) =>
          participant.preferences.maxTravelMinutes === undefined &&
          (travelByMember.find((member) => member.participantId === participant.id)
            ?.durationMinutes ?? 0) > legacyTravelLimit,
        ).length;
      }
      const weightedTravelMinutes = longestTravelMinutes * 0.65 + averageTravelMinutes * 0.35;
      candidates.push({
        id: randomUUID(),
        venue,
        rank: 0,
        scheduledStartsAt: new Date(schedule.startsAt).toISOString(),
        availableParticipantIds: schedule.availableParticipantIds,
        fairnessScore: Math.round((100 / (1 + weightedTravelMinutes / 60)) * 10) / 10,
        averageTravelMinutes: Math.round(averageTravelMinutes * 10) / 10,
        longestTravelMinutes,
        preferenceViolations: countPreferenceViolations(
          venue,
          sharedPreferences,
          participants,
        ),
        travelLimitViolations,
        travelByMember,
        weightedTravelMinutes,
      });
    }
  }

  const fullyMatchedCandidates = candidates.filter(
    (candidate) => candidate.preferenceViolations === 0,
  );
  const travelLimitCompliantCandidates = fullyMatchedCandidates.filter(
    (candidate) => candidate.travelLimitViolations === 0,
  );
  const candidatesToRank =
    travelLimitCompliantCandidates.length > 0
      ? travelLimitCompliantCandidates
      : fullyMatchedCandidates.length > 0
        ? fullyMatchedCandidates
        : candidates.filter(
            (candidate) =>
              candidate.preferenceViolations ===
              Math.min(...candidates.map((item) => item.preferenceViolations)),
          );

  candidatesToRank.sort(
    (first, second) =>
      second.availableParticipantIds.length - first.availableParticipantIds.length ||
      first.weightedTravelMinutes - second.weightedTravelMinutes ||
      Date.parse(first.scheduledStartsAt) - Date.parse(second.scheduledStartsAt),
  );
  const ranked = candidatesToRank.slice(0, 12).map((candidate, index) => ({
    ...candidate,
    rank: index + 1,
  }));
  if (ranked.length === 0) {
    throw new ApiError(
      "No reachable public venue is open for the group's available meeting times.",
      422,
    );
  }

  const result = await admin.rpc("replace_meeting_candidates", {
    p_meeting_id: meetingId,
    p_candidates: ranked.map((candidate) => ({
      id: candidate.id,
      venue_osm_type: candidate.venue.osmType,
      venue_osm_id: candidate.venue.osmId,
      venue: {
        ...candidate.venue,
        availableParticipantIds: candidate.availableParticipantIds,
      },
      scheduled_starts_at: candidate.scheduledStartsAt,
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
