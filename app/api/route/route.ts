import { NextRequest, NextResponse } from "next/server";
import { getRoute } from "@/lib/valhalla";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    if (!body.origin || !body.destination) {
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
      !Number.isFinite(origin.lon) ||
      !Number.isFinite(destination.lat) ||
      !Number.isFinite(destination.lon)
    ) {
      return NextResponse.json(
        {
          error: "Invalid coordinates",
        },
        { status: 400 }
      );
    }

    const route = await getRoute({
      locations: [origin, destination],
      costing: body.mode ?? "auto",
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