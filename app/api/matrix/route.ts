import { NextRequest, NextResponse } from "next/server";

import {
  getTravelTimeMatrix,
  type Location,
  type ValhallaCosting,
} from "@/lib/valhalla";

// Travel modes currently supported by the local Valhalla service.
const VALID_COSTINGS: ValhallaCosting[] = [
  "auto",
  "bicycle",
  "pedestrian",
];


// Checks that a value contains valid latitude and longitude coordinates.
function isLocation(value: unknown): value is Location {
  if (
    typeof value !== "object" ||
    value === null ||
    Array.isArray(value)
  ) {
    return false;
  }

  const location = value as Record<string, unknown>;

  return (
    typeof location.lat === "number" &&
    Number.isFinite(location.lat) &&
    location.lat >= -90 &&
    location.lat <= 90 &&
    typeof location.lon === "number" &&
    Number.isFinite(location.lon) &&
    location.lon >= -180 &&
    location.lon <= 180
  );
}

// Checks that the value is a non-empty array of valid locations.
function isLocationArray(value: unknown): value is Location[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every(isLocation)
  );
}

// Receives participant and candidate locations and returns their travel matrix.
export async function POST(request: NextRequest) {
  try {
    const body: unknown = await request.json();

    if (
      typeof body !== "object" ||
      body === null ||
      Array.isArray(body)
    ) {
      return NextResponse.json(
        { error: "Request body must be an object." },
        { status: 400 }
      );
    }

    const data = body as Record<string, unknown>;

    if (!isLocationArray(data.sources)) {
      return NextResponse.json(
        {
          error:
            "sources must be a non-empty array of valid coordinates.",
        },
        { status: 400 }
      );
    }

    if (!isLocationArray(data.targets)) {
      return NextResponse.json(
        {
          error:
            "targets must be a non-empty array of valid coordinates.",
        },
        { status: 400 }
      );
    }

    const costing = data.costing ?? "auto";

    if (
      typeof costing !== "string" ||
      !VALID_COSTINGS.includes(costing as ValhallaCosting)
    ) {
      return NextResponse.json(
        {
          error:
            "costing must be auto, bicycle, or pedestrian.",
        },
        { status: 400 }
      );
    }

    const result = await getTravelTimeMatrix({
      sources: data.sources,
      targets: data.targets,
      costing: costing as ValhallaCosting,
      units: "kilometers",
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error("Matrix error:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to calculate travel-time matrix.",
      },
      { status: 500 }
    );
  }
}