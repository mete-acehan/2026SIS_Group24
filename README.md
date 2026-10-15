# Convene

Convene helps a group of people find a fair time and place to meet. Each member shares their availability, starting location and preferences, and the app recommends venues that balance travel time across the group, then lets everyone vote on the result.

Built for Sydney: Next.js 16, React 19, Tailwind CSS 4, MapLibre(Testing) &  Valhalla routing.

> **Status: frontend prototype.** This branch (`frontend-prototype`) has the full member flow, but it is driven by demo data in [`lib/demo/convene-demo.ts`](lib/demo/convene-demo.ts). Recommendations, scores and travel times shown in the UI are fixtures, and flow state lives in memory, so refreshing the page resets it. The meetings API, Supabase schema and matrix-based recommendation scoring are being built on the `backend-api` branch.

## Getting started

Requires Node.js 20+ and [pnpm](https://pnpm.io/).

```bash
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000). The dashboard and meetup flow work without any further setup. The geocoding and routing API routes need the services below.

### Environment variables

Create `.env.local` in the project root:

```env
# Geocoding for POST /api/geocode
MAPBOX_ACCESS_TOKEN=<your-mapbox-token>

# Routing for POST /api/route (defaults to http://localhost:8002)
VALHALLA_URL=http://localhost:8002
```

`.env*` files are gitignored, so never commit tokens. The map basemap uses free CARTO tiles and does not need a key.

### Running Valhalla locally (optional)

The [`valhalla/`](valhalla/) folder holds a prebuilt Sydney routing graph built from `Sydney.osm.pbf`. The large `.tar` and `.sqlite` files are stored with Git LFS, so download them first:

```bash
git lfs install
git lfs pull
```

Then start Valhalla in Docker with the folder mounted at `/custom_files`, the path [`valhalla/valhalla.json`](valhalla/valhalla.json) expects:

```bash
docker run -dt --name valhalla -p 8002:8002 \
  -v "$PWD/valhalla:/custom_files" \
  ghcr.io/valhalla/valhalla-scripted:latest
```

To check that it works, open [http://localhost:3000/dev/routing](http://localhost:3000/dev/routing) and calculate a test route.

## Scripts

| Command      | What it does                     |
| ------------ | -------------------------------- |
| `pnpm dev`   | Start the dev server             |
| `pnpm build` | Production build                 |
| `pnpm start` | Serve the production build       |
| `pnpm lint`  | Run ESLint                       |

## User flow

The pages under `app/meetups/` follow the order a meetup moves through:

| Page | Route | Purpose |
| --- | --- | --- |
| Dashboard | `/` | Upcoming meetups and summary cards |
| Create meetup | `/meetups/new` | Name, purpose, date/time window and duration |
| Invite | `/meetups/invite` | Share a link or email invite with the group |
| Availability | `/meetups/availability` | Member marks free time slots, paginated by week |
| Location | `/meetups/location` | Member's starting point and transport mode |
| Preferences | `/meetups/preferences` | Venue type, requirements (free, Wi-Fi, quiet and so on) and maximum travel time |
| Waiting room | `/meetups/waiting` | Tracks who has responded |
| Recommendations | `/meetups/recommendations` | Ranked venues with scores and a map |
| Travel breakdown | `/meetups/travel-breakdown` | Each member's journey to a venue |
| Vote | `/meetups/vote` | Group votes on the shortlisted options |
| Confirmed | `/meetups/confirmed` | Final time and place, plus add to calendar |
| Directions | `/meetups/directions` | Route to the chosen venue |

Flow state is shared across these pages by [`MeetupFlowProvider`](app/meetups/_state/MeetupFlowProvider.tsx).

## API routes

| Method and path | Purpose | Needs |
| --- | --- | --- |
| `GET /api/health` | Health check | — |
| `POST /api/geocode` | Address search via Mapbox, with request validation | `MAPBOX_ACCESS_TOKEN` |
| `POST /api/route` | Point-to-point route for `auto`, `bicycle` or `pedestrian` | Valhalla |

## Project structure

```
app/
  page.tsx                 Dashboard
  meetups/                 Meetup flow pages (see table above)
    _components/           Shared flow UI: header, recommendations map, primitives
    _state/                MeetupFlowProvider (reducer + context)
  api/                     geocode, health and route handlers
  dev/routing/             Valhalla diagnostics page
components/
  dashboard/               Dashboard cards, header, avatar stack
  map/                     MapLibre wrappers (MapView, RouteMap) (Frontend Testing)
lib/
  demo/                    Demo meetup fixture used by the flow
  dashboard/               Dashboard fixture data
  services/                Mapbox geocoding client
  valhalla.ts              Valhalla routing client
  validation/              Request validation (geocode)
types/                     Shared TypeScript types
valhalla/                  Prebuilt Sydney routing graph and config
```

## Known gaps

- `lib/optimisation/*`, `lib/services/tfnsw.ts`, `lib/services/openRouteService.ts` and `lib/validation/midpoint.ts` are empty placeholders.

