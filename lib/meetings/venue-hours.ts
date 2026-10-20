import OpeningHours from "opening_hours";
import tzLookup from "tz-lookup";
import type { Coordinates } from "./shared";

export type VenueHoursInfo = {
  osmType: string;
  osmId: number;
  location: Coordinates;
  openingHours: string | null;
  tags: Record<string, unknown>;
};

const institutionalAmenities = new Set([
  "school",
  "kindergarten",
  "college",
  "university",
  "driving_school",
  "language_school",
]);

const publicMeetingAmenities = new Set([
  "arts_centre",
  "bar",
  "cafe",
  "community_centre",
  "conference_centre",
  "coworking_space",
  "events_venue",
  "fast_food",
  "food_court",
  "ice_cream",
  "library",
  "marketplace",
  "pub",
  "restaurant",
  "theatre",
]);

const foodShops = new Set([
  "bakery",
  "coffee",
  "confectionery",
  "deli",
  "tea",
]);

const activityAmenities = new Set([
  "bowling_alley",
  "cinema",
  "escape_game",
  "gallery",
  "ice_rink",
  "museum",
  "nightclub",
  "planetarium",
  "arts_centre",
  "community_centre",
  "library",
  "theatre",
]);

const activityLeisure = new Set([
  "adult_gaming_centre",
  "amusement_arcade",
  "bowling_alley",
  "fitness_centre",
  "golf_course",
  "ice_rink",
  "miniature_golf",
  "sports_centre",
  "stadium",
  "swimming_pool",
  "water_park",
]);

const publicTourism = new Set([
  "aquarium",
  "artwork",
  "attraction",
  "gallery",
  "museum",
  "picnic_site",
  "theme_park",
  "viewpoint",
  "zoo",
]);

const publicOutdoorLeisure = new Set([
  "common",
  "garden",
  "nature_reserve",
  "park",
  "playground",
  "recreation_ground",
]);

const restrictedAccessValues = new Set([
  "private",
  "no",
  "restricted",
  "permit",
  "employees",
  "staff",
  "members",
  "military",
]);

function tagString(tags: Record<string, unknown>, key: string): string | null {
  const value = tags[key];
  return typeof value === "string" ? value.trim().toLowerCase() : null;
}

export type VenueActivityCategory = "coffee" | "food" | "activities" | "other";

export function venueActivityCategory(
  tags: Record<string, unknown>,
): VenueActivityCategory | null {
  const amenity = tagString(tags, "amenity");
  const shop = tagString(tags, "shop");
  const leisure = tagString(tags, "leisure");
  const tourism = tagString(tags, "tourism");

  if (amenity === "cafe" || amenity === "coffee_shop" || shop === "coffee") {
    return "coffee";
  }
  if (
    amenity === "restaurant" ||
    amenity === "fast_food" ||
    amenity === "food_court" ||
    amenity === "ice_cream" ||
    amenity === "bar" ||
    amenity === "pub" ||
    foodShops.has(shop ?? "")
  ) {
    return "food";
  }
  if (
    activityAmenities.has(amenity ?? "") ||
    activityLeisure.has(leisure ?? "") ||
    publicOutdoorLeisure.has(leisure ?? "") ||
    publicTourism.has(tourism ?? "")
  ) {
    return "activities";
  }
  if (publicMeetingAmenities.has(amenity ?? "")) return "other";
  return null;
}

export function isPublicMeetingVenue(venue: VenueHoursInfo): boolean {
  const amenity = tagString(venue.tags, "amenity");
  const building = tagString(venue.tags, "building");
  const office = tagString(venue.tags, "office");
  const access = tagString(venue.tags, "access");

  if (
    (amenity !== null && institutionalAmenities.has(amenity)) ||
    building === "school" ||
    building === "university" ||
    office === "educational_institution" ||
    (access !== null && restrictedAccessValues.has(access))
  ) {
    return false;
  }

  return venueActivityCategory(venue.tags) !== null;
}

function toVenueLocalDate(timestamp: number, timeZone: string): Date {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(timestamp));
  const part = (type: Intl.DateTimeFormatPartTypes) => {
    const value = parts.find((item) => item.type === type)?.value;
    if (value === undefined) throw new Error(`Missing ${type} in venue-local date.`);
    return Number(value);
  };
  const date = new Date(
    part("year"),
    part("month") - 1,
    part("day"),
    part("hour"),
    part("minute"),
    part("second"),
    new Date(timestamp).getUTCMilliseconds(),
  );
  if (!Number.isFinite(date.getTime())) throw new Error("Invalid venue-local date.");
  return date;
}

function isOpenThroughout(
  hours: InstanceType<typeof OpeningHours>,
  startsAt: number,
  durationMinutes: number,
  timeZone: string,
): boolean {
  const localStart = toVenueLocalDate(startsAt, timeZone);
  const localEnd = toVenueLocalDate(startsAt + durationMinutes * 60_000, timeZone);
  if (localEnd.getTime() <= localStart.getTime()) return false;

  return hours
    .getOpenIntervals(localStart, localEnd)
    .some(
      ([intervalStart, intervalEnd, unknown]) =>
        !unknown &&
        intervalStart.getTime() <= localStart.getTime() &&
        intervalEnd.getTime() >= localEnd.getTime(),
    );
}

export function getOpenMeetingStartTimes(
  venue: VenueHoursInfo,
  startsAtTimes: number[],
  durationMinutes: number,
  includeUnknownOpeningHours = false,
): Set<number> {
  if (!isPublicMeetingVenue(venue)) return new Set();

  const openingHours = venue.openingHours?.trim();
  if (!openingHours) {
    return includeUnknownOpeningHours ||
      publicOutdoorLeisure.has(tagString(venue.tags, "leisure") ?? "")
      ? new Set(startsAtTimes)
      : new Set();
  }

  let timeZone: string;
  let hours: InstanceType<typeof OpeningHours>;
  try {
    timeZone = tzLookup(venue.location.latitude, venue.location.longitude);
    hours = new OpeningHours(openingHours);
  } catch (error) {
    console.warn("Skipping venue with invalid opening-hours metadata.", {
      osmType: venue.osmType,
      osmId: venue.osmId,
      error: error instanceof Error ? error.message : String(error),
    });
    return new Set();
  }

  return new Set(
    startsAtTimes.filter((startsAt) => {
      try {
        return isOpenThroughout(hours, startsAt, durationMinutes, timeZone);
      } catch (error) {
        console.warn("Could not evaluate venue opening hours for a meeting time.", {
          osmType: venue.osmType,
          osmId: venue.osmId,
          error: error instanceof Error ? error.message : String(error),
        });
        return false;
      }
    }),
  );
}
