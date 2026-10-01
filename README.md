# Convene

Convene is a Next.js app that helps a group of people find a fair meetup time and place everyone shares their availability and location, and the app scores candidate times/locations for overall convenience.

## Getting Started

First, run the development server:

```bash
pnpm dev
# or
npm run dev
# or
yarn dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## Features

### Create a meetup

The `/meetups/new` page lets an organizer set up a meetup before inviting the group:

- Name the meetup and pick a purpose (group study, assignment work, presentation practice, casual meetup, or a custom one).
- Define a date/time window (earliest possible start, latest possible end) that members will later mark their availability within.
- Choose an expected duration for the session.

![Create a meetup page](docs/screenshots/create-meetup.png)

### Meeting recommendations map

The `/meetups/recommendations` page calls `POST /api/midpoint` and plots the ranked meeting points on a MapLibre map (CARTO/OpenStreetMap basemap), with each member's journey to the selected venue. It currently uses a demo group from `lib/meetups/fixtures.ts` until member locations are stored.

`POST /api/midpoint`:

1. Validates the participants (2-10) and preferences.
2. Resolves each location: uses `location.coordinates` when given, otherwise geocodes `location.query` via Mapbox.
3. Shortlists nearby Sydney transport hubs as candidates (`lib/optimisation/candidateGenerate.ts`).
4. Gets travel times from every participant to every candidate: live TfNSW Trip Planner journeys for public transport when `TFNSW_API_KEY` is set, otherwise a distance-based estimate (`lib/services/travelTime.ts`).
5. Scores each candidate on worst-case travel, average travel and spread, and ranks them (`lib/optimisation/scoring.ts`).

```json
{
  "participants": [
    { "name": "Alex", "location": { "query": "Parramatta NSW" } },
    { "name": "Maya", "location": { "query": "Chatswood NSW", "coordinates": { "latitude": -33.7969, "longitude": 151.1832 } } }
  ],
  "preferences": { "transportMode": "public_transport", "maxTravelMinutes": 60 }
}
```

### Environment variables

Set these in `.env.local` (both optional for local development):

- `MAPBOX_ACCESS_TOKEN` — geocoding for locations sent without coordinates.
- `TFNSW_API_KEY` — live public transport travel times from the [TfNSW Open Data Hub](https://opendata.transport.nsw.gov.au/); without it travel times are estimated.

## Project structure

- `app/meetups/new/page.tsx` — the create-meetup form described above.
- `app/api/geocode/route.ts` — geocoding API route.
- `app/api/health/route.ts` — health check API route.
- `app/api/midpoint/route.ts` — ranks fair meeting points for a group.
- `components/map/MeetupMap.tsx` — MapLibre map of members and candidate venues.
- `lib/services/tfnsw.ts` — TfNSW Trip Planner integration for public transport times.
- `lib/data/sydneyHubs.ts` — candidate meeting points (major Sydney transport hubs).
- `lib/services/mapbox.ts` — Mapbox integration for geocoding/mapping.
- `lib/validation/` — request validation for the geocode and midpoint endpoints.
- `lib/optimisation/` — fairness scoring and candidate generation for ranking meetup options.
- `types/` — shared TypeScript types for locations, midpoints, participants, and travel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!
