import { NextRequest, NextResponse } from "next/server";
import { getRoute } from "@/lib/valhalla";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isRouteCosting(
  value: unknown,
): value is "auto" | "bicycle" | "pedestrian" | "multimodal" {
  return (
    value === "auto" ||
    value === "bicycle" ||
    value === "pedestrian" ||
    value === "multimodal"
  );
}

export async function POST(request: NextRequest) {
  try {
    const body: unknown = await request.json();

    if (
      !isRecord(body) ||
      !isRecord(body.origin) ||
      !isRecord(body.destination)
    ) {
      return NextResponse.json(
        {
          error: "origin and destination are required",
        },
        { status: 400 }
      );
    }

    const origin = {
      lat: Number(body.origin.lat),
      lon: Number(body.origin.lon),
    };

    const destination = {
      lat: Number(body.destination.lat),
      lon: Number(body.destination.lon),
    };

    if (
      !Number.isFinite(origin.lat) ||
      origin.lat < -90 ||
      origin.lat > 90 ||
      !Number.isFinite(origin.lon) ||
      origin.lon < -180 ||
      origin.lon > 180 ||
      !Number.isFinite(destination.lat) ||
      destination.lat < -90 ||
      destination.lat > 90 ||
      !Number.isFinite(destination.lon) ||
      destination.lon < -180 ||
      destination.lon > 180
    ) {
      return NextResponse.json(
        {
          error: "Invalid coordinates",
        },
        { status: 400 }
      );
    }

    const costing = body.mode ?? "auto";
    if (!isRouteCosting(costing)) {
      return NextResponse.json(
        {
          error: "Invalid routing mode",
        },
        { status: 400 }
      );
    }

    const route = await getRoute({
      locations: [origin, destination],
      costing,
      units: "kilometers",
    });

    return NextResponse.json(route);
  } catch (error) {
    console.error("Routing error:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to calculate route",
      },
      { status: 500 }
    );
  }
}