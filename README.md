# Convene

Convene helps a group choose a meeting place that balances everyone's travel time. Next.js Route Handlers provide the browser API, Supabase/Postgres stores meetings, privacy-safe participant locations, OSM map features and venues, and Valhalla calculates group travel times.

## Local setup

1. Install dependencies with `pnpm install`.
2. Configure server-only environment variables:

   ```env
   SUPABASE_URL=https://<project-ref>.supabase.co
   SUPABASE_SECRET_KEY=<server-only-secret-key>
   NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable-key>
   VALHALLA_URL=http://localhost:8002
   NEXT_PUBLIC_MARTIN_TILE_URL=http://localhost:3500
   NEXT_PUBLIC_MARTIN_ATTRIBUTION=© OpenStreetMap contributors
   ```

   Address search uses Photon’s hosted public API and needs no API key or local installation. Use it fairly; the demo service may throttle or change without notice. Configure Supabase Auth to disable email confirmations to enable immediate account activation. Never prefix the Supabase secret key or database credentials with `NEXT_PUBLIC_` or send them to the browser. The publishable key is intended for browser auth; the secret key is server-only. The Martin URL and attribution are public browser configuration. `NEXT_PUBLIC_MARTIN_TILE_URL` is the base URL of Martin, not a tile template; the client requests the `planet_osm_point`, `planet_osm_line`, `planet_osm_roads`, and `planet_osm_polygon` sources from it.
3. Link the Supabase CLI to the project, then apply the schema and migrations:

   ```sh
   pnpm dlx supabase link --project-ref <project-ref>
   pnpm dlx supabase db push
   ```

4. This migration reads the existing `planet_osm_point`, `planet_osm_line`, `planet_osm_roads`, and `planet_osm_polygon` tables directly; it does not alter or copy their data. The spatial query functions expect PostGIS functions and geometry operators in the `extensions` schema, with a consistent SRID across the osm2pgsql geometry columns. The existing tables should not be granted directly to browser roles; all new map access goes through server-only functions.
5. Start the app with `pnpm dev`. Valhalla must expose `/sources_to_targets` for walking, driving, and cycling estimates. Valhalla does not support multimodal costing on that matrix endpoint, so public-transport estimates use bounded-concurrency `/route` requests for each attendee, venue, and available meeting time. The selected meeting departure time is sent in the origin's local timezone. Public transport also requires transit-connected tiles and GTFS data loaded by Valhalla.

The app-owned meeting tables have RLS enabled and browser roles have no table grants. Existing osm2pgsql tables are not modified; server-only SQL functions read them and return bounded, sanitized map/venue data. Supabase Auth sessions identify account owners and invited friends; the server uses the Supabase secret key only after verifying the session with `auth.getUser()`. Account profiles and starting coordinates are private, and exact participant coordinates are returned only to their owner.

## OSM query performance

The `optimize_osm_spatial_rpc_queries` migration reduces work in the read-only OSM RPCs: map rows are limited per source before GeoJSON/property conversion, venue rows are filtered to named venue-like records before geometry conversion, and each venue's representative point is transformed once. Apply it with `pnpm dlx supabase db push`.

The OSM tables themselves remain unchanged. For spatial viewport requests to scale, verify that each existing `way` column already has a GiST index and that table statistics are current. This read-only query lists matching indexes:

```sql
select tablename, indexname, indexdef
from pg_indexes
where schemaname = 'public'
  and tablename in (
    'planet_osm_point',
    'planet_osm_line',
    'planet_osm_roads',
    'planet_osm_polygon'
  )
  and indexdef ilike '%using gist%'
  and indexdef ilike '%way%';
```

Use `EXPLAIN (ANALYZE, BUFFERS)` on the viewport predicates to confirm the plan uses those indexes rather than sequentially scanning large tables. If an index is missing, adding one would alter the pre-existing OSM schema; treat that as a separate, explicitly reviewed database change rather than applying it as part of this app migration. Keep map requests scoped to the visible viewport and avoid repeatedly fetching the maximum feature limit when zoomed far out.

## Workflow and API

Meeting dates are ISO-8601 timestamps. Supported durations are 30-minute increments from 30 minutes to 3.5 hours. Participants select availability in 30-minute blocks, and their travel-time preference may be capped or set to no limit. `bbox` values are `minLongitude,minLatitude,maxLongitude,maxLatitude`.

## Frontend and backend boundaries

Account creation and login begin at `/login` and `/signup`. Each account has a unique username and private starting location; users send mutual friend requests from `/friends`, update their starting location in `/settings`, and select accepted friends when creating a meeting. Invitations appear on each invited user's dashboard. Signed-in owners and participants access their meeting through their account session, while existing legacy invitation links remain supported. The selected venue/activity category and supported accessibility, hours, and budget requirements map to the API preferences; unsupported prototype-only requirements have been removed.

All map surfaces use the shared MapLibre style in `components/map/map-style.ts` and vector tiles served by Martin from the existing `planet_osm_*` tables. Martin is the basemap source; `/api/map/features` is a separate bounded GeoJSON endpoint and is not a second tile source. The maps do not depend on CARTO tiles.

| Method and path | Purpose | Access |
| --- | --- | --- |
| `POST /api/meetings` | Create a meeting and invite selected accepted friends | Signed-in account |
| `GET /meetings/{meetingId}` | View meeting, approximate member locations, recommendations, and respond or vote | Signed-in meeting member or legacy participant invitation link |
| `GET /api/meetings/{meetingId}` | Read meeting settings, response counts, approximate member map pins, recommendations, and votes; the caller also receives their own submitted point | Meeting member account or legacy bearer token |
| `PATCH /api/meetings/{meetingId}` | Edit meeting details and invite additional accepted friends without replacing existing participants or responses | Signed-in meeting host |
| `POST /api/meetings/{meetingId}/participants` | Add legacy named invitees | Organizer account or legacy token |
| `POST /api/meetings/{meetingId}/responses` | Submit or update the caller's private starting point, offset map point, travel mode, and preferences | Meeting-member account or legacy participant token |
| `PATCH /api/meetings/{meetingId}/settings` | Update legacy meeting travel limits and venue filters before recommendations are generated | Organizer account or legacy token |
| `POST /api/meetings/{meetingId}/recommendations` | Find nearby OSM venues and score Valhalla travel times; accepts `includeUnknownOpeningHours` to include venues without listed hours | Organizer account or legacy token |
| `POST /api/meetings/{meetingId}/votes` | Cast or change the caller's venue vote | Meeting-member account or legacy participant token |
| `POST /api/meetings/{meetingId}/finalize` | Select the confirmed venue and close voting | Organizer account or legacy token |
| `POST /api/meetings/{meetingId}/reopen` | Reopen a finalised meeting for changes and voting | Meeting host |
| `POST /api/meetings/{meetingId}/host` | Transfer hosting to another account-backed meeting participant | Signed-in meeting host |
| `DELETE /api/meetings/{meetingId}/attendance` | Decline an invitation or withdraw from a meeting | Signed-in meeting participant who is not the host |
| `DELETE /api/meetings/{meetingId}` | Cancel and permanently delete the meeting for everyone | Signed-in meeting host |
| `POST /api/meetings/{meetingId}/directions` | Calculate a private Valhalla route from the caller's exact submitted point to the finalized venue | Meeting-member account or legacy participant token |
| `POST /api/meetings/{meetingId}/directions/location` | Set or update only the caller's private point for finalized-meeting directions | Meeting-member account or legacy participant token |
| `GET /api/venues?bbox=...&limit=100` | Read named OSM venues derived from point and polygon features | Public, bounded viewport |
| `GET /api/map/features?bbox=...` | Read viewport-filtered GeoJSON derived from all four osm2pgsql tables | Public, bounded viewport |
| `POST /api/geocode` | Search addresses with the configured geocoder | Public; geocoder configuration required |

Every invitation and organizer capability is a cryptographically random bearer token. The API returns raw tokens only when first creating them; it stores only SHA-256 hashes. Invite URLs put the participant token in the URL fragment (`#invite=...`), which is not sent in HTTP requests or referrer headers. Clients should immediately read the fragment, remove it from browser history, and send the token in `Authorization: Bearer ...`. Never log or expose these tokens.

Capability-token behavior described above is retained for legacy meetings only. New account-backed meetings do not return bearer tokens; invitees access their meeting after signing in.

### Creating a meeting

The creation request accepts an availability window and a meeting duration; the `startsAt` and `endsAt` fields are retained for compatibility and are initialized from that window and duration. Availability is stored as unique 30-minute blocks in `meeting_availability`. Candidates include a scheduled start time and the IDs of the participants available for that option. Apply all migrations, including `supabase/migrations/20261017064842_half_hour_availability_slots.sql`, before using the linked flow.

Participants submit their availability, geocoded starting point, travel mode, and preferences from the invite link. The organiser can edit meeting details and append accepted friends without replacing any existing participant responses. Edits clear stale recommendations and votes so they can be regenerated; a finalised meeting can be reopened by its host for further changes and voting. On the dashboard, a participant can decline an invitation or withdraw attendance. The host can transfer hosting to an invited account participant, then withdraw, or cancel and delete the entire meeting. Withdrawal removes the participant and invalidates recommendations and votes; if fewer than two participants remain, the meeting is automatically deleted. The organiser can generate or update recommendations after at least two members respond and finalise an option through the corresponding API endpoints. Recommendations normally require venues to have known opening hours or be a public outdoor space; organisers can opt to include other public venues without listed hours, which should be checked directly before choosing. The recommendation and voting pages hydrate from persisted meeting data and poll for updates. The interactive MapLibre map renders obfuscated member coordinates and ranked venue recommendations; Valhalla provides group travel estimates and private directions from each participant's submitted location to the finalised venue. Finalised meetings offer an `.ics` calendar download.

Browsers fetch vector tiles directly from Martin, so the configured Martin URL must be reachable from each user's browser and Martin must allow the app's origin through CORS. The map loads each source's TileJSON metadata so MapLibre can avoid requesting tiles outside that source's data bounds; detailed roads, waterways, and railways are deferred at smaller scales to avoid expensive low-zoom tiles. Residential streets come from `planet_osm_line` (the smaller `planet_osm_roads` source only contains major roads) and appear from zoom 13. Place and road labels use the browser's local Arial font through MapLibre's local-font support, so no external glyph server is needed. `localhost:3500` is for local development only; set the public Martin URL before building/deploying the app. This public URL is bundled into the client at build time. Because Martin makes its configured sources available to clients, connect it with a dedicated read-only database role restricted to the intended OSM tables, and do not use the Supabase service-role key, database owner, or a connection that publishes meeting tables.

```json
{
  "title": "CS Assignment Sprint",
  "purpose": "study",
  "startsAt": "2026-10-04T08:00:00Z",
  "endsAt": "2026-10-04T10:00:00Z",
  "availabilityStartsAt": "2026-10-04T08:00:00Z",
  "availabilityEndsAt": "2026-10-06T18:00:00Z",
  "durationMinutes": 120,
  "transportMode": "public_transport",
  "preferences": {
    "wheelchairAccessible": false,
    "openLate": false,
    "budgetFriendly": true
  },
  "inviteeUserIds": ["<accepted-friend-user-id>", "<another-accepted-friend-user-id>"]
}
```

For a custom purpose, set `"purpose": "custom"` and provide `"customPurpose"`. A meeting can contain up to 30 members including the host. Every invitee ID must belong to an accepted friend. The `201` response includes the created meeting; invitees receive a dashboard invitation.

### Responding with a location

```json
{
  "coordinates": { "latitude": -33.883, "longitude": 151.2 },
  "transportMode": "walking",
  "preferences": { "wheelchairAccessible": true, "maxTravelMinutes": 45 },
  "availability": [
    "2026-10-04T08:00:00Z",
    "2026-10-04T09:00:00Z"
  ]
}
```

Address text is not accepted or stored by the meeting API. The submitted coordinates are stored privately for the participant's own directions, while a separately displaced point (200–350 metres away) is shared with the group and used for maps and travel recommendations. Availability entries must be unique half-hour blocks inside the meeting window; the window may not exceed 31 days. Clients must not include the original address in logs, analytics, or meeting metadata.

Recommendation candidates first favour meeting times with more available respondents, then are ranked using `0.65 × longest member journey + 0.35 × average journey` for those available at that time. Each available member's duration and distance is retained with the venue so the UI can show travel burdens and fairness. Venue discovery admits only public-facing businesses, attractions, and public outdoor spaces that are plausible group meeting places; institutional, restricted, and unsuitable amenities such as vending machines are excluded. Coffee, food, activities, and other meeting places are categorised from their OSM tags, and recommendations are selected in a stable, balanced order across every category requested by the host or responding participants before filling remaining places by proximity. Recommendation generation first keeps venues matching group preferences and individual travel limits; if none qualify, it relaxes travel limits while preserving preferences, then relaxes preferences only as needed. Meeting availability and venue opening-hour checks remain strict throughout (except for venues without listed hours explicitly allowed by the organiser). For account meetings, each person's own travel-time limit is used in the initial strict pass; there is no host-wide travel-time cap. Re-running recommendations atomically replaces the previous candidate set and clears its votes.

### Meeting states

`collecting_responses → recommendations_ready → voting → finalized`

Only the organiser can change meeting settings, create recommendations, or finalise; only a participant who has submitted a response can vote. Finalisation returns the selected candidate ID and updates the meeting start/end to the selected schedule. The normal read response includes its venue and schedule for calendar integration.

If a member changes their response after recommendations or voting have started, the API clears the now-stale candidates and votes and returns the meeting to `collecting_responses`.

When a participant withdraws, their participant row, availability, and votes are removed. For a meeting with at least two remaining participants, recommendations and votes are cleared and the meeting returns to `collecting_responses` so the host can regenerate fair options. If fewer than two participants remain, the meeting and its associated data are deleted. Hosting transfer and meeting deletion are account-host actions; a host must transfer hosting before withdrawing.

## Privacy and deployment notes

- `meeting_participants` stores no address string. Exact submitted coordinates and account starting locations are private and only returned to the owning account; all shared map pins and recommendation calculations use separately stored 200–350 metre offset coordinates. Existing responses created before the exact-location migration have no recoverable exact point, so those participants enter their starting point once on the finalized directions page.
- Venue and map features are queried directly from the existing osm2pgsql tables; their schema and data are not modified. Address and contact fields are stripped from OSM properties before map features are returned. Meeting data requires an organizer or participant capability.
- Supabase secret credentials stay server-side. Account data is accessed through authenticated server routes; meeting and OSM tables have RLS enabled, and browser roles do not receive direct table access. Atomic, service-role-only RPCs handle multi-row creation and state transitions.
- Do not use the existing `/api/route` endpoint to generate group recommendations: the meeting recommendation service uses Valhalla's matrix endpoint for walking, driving, and cycling, and bounded-concurrency point-to-point `/route` requests for public transport. `/api/route` is retained for the developer routing preview; meeting directions use `/api/meetings/{meetingId}/directions`.
