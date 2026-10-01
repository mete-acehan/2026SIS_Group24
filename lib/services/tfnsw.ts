import type { Coordinates } from "../../types/location";

const TFNSW_TRIP_PLANNER_URL = "https://api.transport.nsw.gov.au/v1/tp/trip";
const SYDNEY_TIME_ZONE = "Australia/Sydney";
const TRIPS_TO_COMPARE = 3;

type TfnswTripResponse = {
  journeys?: TfnswJourney[];
};

type TfnswJourney = {
  legs?: TfnswLeg[];
};

type TfnswLeg = {
  duration?: number;
  distance?: number;
  origin?: {
    departureTimePlanned?: string;
    departureTimeEstimated?: string;
  };
  destination?: {
    arrivalTimePlanned?: string;
    arrivalTimeEstimated?: string;
  };
};

export type PublicTransportJourney = {
  durationMinutes: number;
  distanceMeters?: number;
};

export class TfnswConfigurationError extends Error {
  constructor() {
    super("TFNSW_API_KEY is not configured.");
    this.name = "TfnswConfigurationError";
  }
}

export class TfnswRequestError extends Error {
  constructor(public readonly status: number) {
    super(`TfNSW trip planner request failed with status ${status}.`);
    this.name = "TfnswRequestError";
  }
}

export function isTfnswConfigured(apiKey = process.env.TFNSW_API_KEY): boolean {
  return Boolean(apiKey);
}

// Returns the fastest public transport journey departing at `departAt`, or
// null when the trip planner finds no journey between the two points.
export async function getPublicTransportJourney(
  origin: Coordinates,
  destination: Coordinates,
  departAt: Date,
  apiKey = process.env.TFNSW_API_KEY,
): Promise<PublicTransportJourney | null> {
  if (!apiKey) {
    throw new TfnswConfigurationError();
  }

  const response = await fetch(buildTripUrl(origin, destination, departAt), {
    headers: {
      Accept: "application/json",
      Authorization: `apikey ${apiKey}`,
    },
  });

  if (!response.ok) {
    throw new TfnswRequestError(response.status);
  }

  const data = (await response.json()) as TfnswTripResponse;
  const journeys = (data.journeys ?? []).flatMap((journey) => {
    const normalized = normalizeJourney(journey);
    return normalized ? [normalized] : [];
  });

  if (journeys.length === 0) {
    return null;
  }

  return journeys.reduce((fastest, journey) =>
    journey.durationMinutes < fastest.durationMinutes ? journey : fastest,
  );
}

function buildTripUrl(
  origin: Coordinates,
  destination: Coordinates,
  departAt: Date,
): string {
  const { date, time } = formatSydneyDateTime(departAt);
  const url = new URL(TFNSW_TRIP_PLANNER_URL);
  url.searchParams.set("outputFormat", "rapidJSON");
  url.searchParams.set("coordOutputFormat", "EPSG:4326");
  url.searchParams.set("depArrMacro", "dep");
  url.searchParams.set("itdDate", date);
  url.searchParams.set("itdTime", time);
  url.searchParams.set("type_origin", "coord");
  url.searchParams.set("name_origin", formatCoordinate(origin));
  url.searchParams.set("type_destination", "coord");
  url.searchParams.set("name_destination", formatCoordinate(destination));
  url.searchParams.set("calcNumberOfTrips", String(TRIPS_TO_COMPARE));
  url.searchParams.set("TfNSWTR", "true");

  return url.toString();
}

// TfNSW expects "longitude:latitude:EPSG:4326".
function formatCoordinate(coordinates: Coordinates): string {
  return `${coordinates.longitude}:${coordinates.latitude}:EPSG:4326`;
}

function formatSydneyDateTime(value: Date): { date: string; time: string } {
  const parts = new Intl.DateTimeFormat("en-AU", {
    timeZone: SYDNEY_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(value);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((entry) => entry.type === type)?.value ?? "";

  return {
    date: `${part("year")}${part("month")}${part("day")}`,
    time: `${part("hour")}${part("minute")}`,
  };
}

function normalizeJourney(journey: TfnswJourney): PublicTransportJourney | null {
  const legs = journey.legs ?? [];

  if (legs.length === 0) {
    return null;
  }

  const firstLeg = legs[0];
  const lastLeg = legs[legs.length - 1];
  const departure = parseTime(
    firstLeg.origin?.departureTimeEstimated ?? firstLeg.origin?.departureTimePlanned,
  );
  const arrival = parseTime(
    lastLeg.destination?.arrivalTimeEstimated ?? lastLeg.destination?.arrivalTimePlanned,
  );

  // Door-to-door time includes transfers; fall back to summing leg durations.
  const durationSeconds =
    departure !== null && arrival !== null && arrival > departure
      ? (arrival - departure) / 1000
      : legs.reduce((total, leg) => total + (leg.duration ?? 0), 0);

  if (durationSeconds <= 0) {
    return null;
  }

  const distanceMeters = legs.reduce((total, leg) => total + (leg.distance ?? 0), 0);

  return {
    durationMinutes: Math.max(1, Math.round(durationSeconds / 60)),
    distanceMeters: distanceMeters > 0 ? distanceMeters : undefined,
  };
}

function parseTime(value: string | undefined): number | null {
  if (!value) {
    return null;
  }

  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? timestamp : null;
}
