import type { Coordinates, GeocodeRequest } from "../../types/location";

export type ValidationError = {
  field: string;
  message: string;
};

export type ValidationResult<T> =
  | {
      ok: true;
      data: T;
    }
  | {
      ok: false;
      errors: ValidationError[];
    };

const MAX_GEOCODE_LIMIT = 10;
const MAX_GEOCODE_QUERY_LENGTH = 200;

export function validateGeocodeRequest(input: unknown): ValidationResult<GeocodeRequest> {
  if (!isPlainObject(input)) {
    return {
      ok: false,
      errors: [{ field: "body", message: "Request body must be an object." }],
    };
  }

  const errors: ValidationError[] = [];
  const query = input.query;
  const limit = input.limit;
  const proximity = input.proximity;
  const normalizedQuery = typeof query === "string" ? query.trim() : "";
  let normalizedLimit: number | undefined;
  let normalizedProximity: Coordinates | undefined;

  if (normalizedQuery.length === 0) {
    errors.push({ field: "query", message: "Query is required." });
  } else if (normalizedQuery.length > MAX_GEOCODE_QUERY_LENGTH) {
    errors.push({
      field: "query",
      message: `Query must be at most ${MAX_GEOCODE_QUERY_LENGTH} characters.`,
    });
  }

  if (limit !== undefined) {
    if (
      typeof limit !== "number" ||
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > MAX_GEOCODE_LIMIT
    ) {
      errors.push({
        field: "limit",
        message: `Limit must be an integer between 1 and ${MAX_GEOCODE_LIMIT}.`,
      });
    } else {
      normalizedLimit = limit;
    }
  }

  if (proximity !== undefined) {
    if (!isCoordinates(proximity)) {
      errors.push({
        field: "proximity",
        message: "Proximity must include valid latitude and longitude numbers.",
      });
    } else {
      normalizedProximity = proximity;
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  const request: GeocodeRequest = {
    query: normalizedQuery,
  };

  if (normalizedLimit !== undefined) {
    request.limit = normalizedLimit;
  }

  if (normalizedProximity !== undefined) {
    request.proximity = normalizedProximity;
  }

  return { ok: true, data: request };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isCoordinates(value: unknown): value is Coordinates {
  if (!isPlainObject(value)) {
    return false;
  }

  return (
    typeof value.latitude === "number" &&
    Number.isFinite(value.latitude) &&
    value.latitude >= -90 &&
    value.latitude <= 90 &&
    typeof value.longitude === "number" &&
    Number.isFinite(value.longitude) &&
    value.longitude >= -180 &&
    value.longitude <= 180
  );
}
