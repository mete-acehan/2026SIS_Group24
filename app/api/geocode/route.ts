import {
  geocodeLocation,
  PhotonRequestError,
} from "../../../lib/services/photon";
import { validateGeocodeRequest } from "../../../lib/validation/geocode";

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return Response.json(
      {
        error: "Invalid JSON request body.",
      },
      { status: 400 },
    );
  }

  const validation = validateGeocodeRequest(body);

  if (!validation.ok) {
    return Response.json(
      {
        error: "Invalid geocode request.",
        details: validation.errors,
      },
      { status: 400 },
    );
  }

  try {
    const geocodeResponse = await geocodeLocation(validation.data);
    return Response.json(geocodeResponse);
  } catch (error) {
    if (error instanceof PhotonRequestError) {
      console.error("Photon geocoding request failed:", error.message);
      return Response.json(
        {
          error: error.message,
        },
        { status: 502 },
      );
    }

    console.error(
      "Unexpected Photon geocoding error:",
      error instanceof Error ? error.message : "Unknown error",
    );
    return Response.json(
      {
        error: "Unexpected Photon geocoding error.",
      },
      { status: 500 },
    );
  }
}
