import {
  MapboxConfigurationError,
  MapboxRequestError,
  reverseGeocodeLocation,
} from "../../../lib/services/mapbox";
import { validateReverseGeocodeRequest } from "../../../lib/validation/geocode";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  const validation = validateReverseGeocodeRequest(body);

  if (!validation.ok) {
    return Response.json(
      {
        error: "Invalid reverse geocode request.",
        details: validation.errors,
      },
      { status: 400 },
    );
  }

  try {
    return Response.json(await reverseGeocodeLocation(validation.data), {
      headers: NO_STORE_HEADERS,
    });
  } catch (error) {
    if (error instanceof MapboxConfigurationError) {
      return Response.json(
        { error: "Geocoding service is not configured." },
        { status: 500 },
      );
    }

    if (error instanceof MapboxRequestError) {
      return Response.json(
        { error: "Geocoding provider request failed." },
        { status: 502 },
      );
    }

    return Response.json(
      { error: "Unexpected reverse geocoding error." },
      { status: 500 },
    );
  }
}
