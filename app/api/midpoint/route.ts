import {
  MapboxConfigurationError,
  MapboxRequestError,
} from "../../../lib/services/mapbox";
import {
  findMeetingPoints,
  LocationNotFoundError,
  NoCandidatesError,
} from "../../../lib/services/midpoint";
import { validateMidpointRequest } from "../../../lib/validation/midpoint";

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

  const validation = validateMidpointRequest(body);

  if (!validation.ok) {
    return Response.json(
      {
        error: "Invalid midpoint request.",
        details: validation.errors,
      },
      { status: 400 },
    );
  }

  try {
    const midpointResponse = await findMeetingPoints(validation.data);
    return Response.json(midpointResponse);
  } catch (error) {
    if (error instanceof LocationNotFoundError) {
      return Response.json(
        {
          error: "Could not find one of the participant locations.",
          details: [
            {
              field: `participants[${error.participantIndex}].location.query`,
              message: "No matching location found.",
            },
          ],
        },
        { status: 422 },
      );
    }

    if (error instanceof NoCandidatesError) {
      return Response.json(
        {
          error: "No meeting points could be found for these locations.",
        },
        { status: 422 },
      );
    }

    if (error instanceof MapboxConfigurationError) {
      return Response.json(
        {
          error:
            "Geocoding service is not configured. Provide coordinates for each location or set MAPBOX_ACCESS_TOKEN.",
        },
        { status: 500 },
      );
    }

    if (error instanceof MapboxRequestError) {
      return Response.json(
        {
          error: "Geocoding provider request failed.",
        },
        { status: 502 },
      );
    }

    return Response.json(
      {
        error: "Unexpected error while finding meeting points.",
      },
      { status: 500 },
    );
  }
}
