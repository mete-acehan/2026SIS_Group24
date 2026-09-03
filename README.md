# Convene

Convene is a Next.js app that helps a group of people find a fair meetup time and place — everyone shares their availability and location, and the app scores candidate times/locations for overall convenience.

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

## Project structure

- `app/meetups/new/page.tsx` — the create-meetup form described above.
- `app/api/geocode/route.ts` — geocoding API route.
- `app/api/health/route.ts` — health check API route.
- `lib/services/mapbox.ts` — Mapbox integration for geocoding/mapping.
- `lib/validation/geocode.ts` — request validation for the geocode endpoint.
- `lib/optimisation/` — fairness scoring and candidate generation for ranking meetup options.
- `types/` — shared TypeScript types for locations, midpoints, participants, and travel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!
