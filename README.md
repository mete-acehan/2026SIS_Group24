# Convene backend

Convene helps a group choose a meeting place that balances everyone's travel time. Next.js Route Handlers provide the browser API, Supabase/Postgres stores meetings, privacy-safe participant locations, OSM map features and venues, and Valhalla calculates group travel times.

## Local setup

1. Install dependencies with `pnpm install`.
2. Configure server-only environment variables:

   ```env
   SUPABASE_URL=https://<project-ref>.supabase.co
   SUPABASE_SECRET_KEY=<server-only-secret-key>
   VALHALLA_URL=http://localhost:8002
   MAPBOX_ACCESS_TOKEN=<optional-geocoding-token>
   ```

   Never prefix the Supabase secret key with `NEXT_PUBLIC_` or send it to the browser.
3. Link the Supabase CLI to the project, then apply the schema:

   ```sh
   pnpm dlx supabase link --project-ref <project-ref>
   pnpm dlx supabase db push
   ```

4. This migration reads the existing `planet_osm_point`, `planet_osm_line`, `planet_osm_roads`, and `planet_osm_polygon` tables directly; it does not alter or copy their data. The spatial query functions expect PostGIS functions and geometry operators in the `extensions` schema, with a consistent SRID across the osm2pgsql geometry columns. The existing tables should not be granted directly to browser roles; all new map access goes through server-only functions.
5. Start the app with `pnpm dev`. For travel recommendations, Valhalla must expose `/sources_to_targets`; public-transport routing uses Valhalla's `multimodal` costing and needs transit data in its tiles.

The app-owned meeting tables have RLS enabled and browser roles have no table grants. Existing osm2pgsql tables are not modified; server-only SQL functions read them and return bounded, sanitized map/venue data. The API uses the Supabase secret key only on the server, after validating meeting capability tokens where applicable. Future account authentication can replace these temporary capabilities without changing the meeting workflow routes.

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

Meeting dates are ISO-8601 timestamps. Supported durations are 30-minute increments from 30 minutes to 3.5 hours. `bbox` values are `minLongitude,minLatitude,maxLongitude,maxLatitude`.

| Method and path | Purpose | Access |
| --- | --- | --- |
| `POST /api/meetings` | Create a meeting, organizer, and optional named invitees | Open during the pre-auth prototype |
| `GET /api/meetings/{meetingId}` | Read meeting settings, response counts, approximate member map pins, recommendations, and votes | Organizer or meeting participant bearer token |
| `POST /api/meetings/{meetingId}/participants` | Add invitees and issue individual invite links | Organizer token |
| `POST /api/meetings/{meetingId}/responses` | Submit or update a participant's approximate location, travel mode, and preferences | That participant's token |
| `POST /api/meetings/{meetingId}/recommendations` | Find nearby OSM venues and score Valhalla travel matrices | Organizer token |
| `POST /api/meetings/{meetingId}/votes` | Cast or change a participant's venue vote | That participant's token |
| `POST /api/meetings/{meetingId}/finalize` | Select the confirmed venue and close voting | Organizer token |
| `GET /api/venues?bbox=...&limit=100` | Read named OSM venues derived from point and polygon features | Public, bounded viewport |
| `GET /api/map/features?bbox=...` | Read viewport-filtered GeoJSON derived from all four osm2pgsql tables | Public, bounded viewport |
| `POST /api/geocode` | Search addresses with the configured geocoder | Public; geocoder configuration required |

Every invitation and organizer capability is a cryptographically random bearer token. The API returns raw tokens only when first creating them; it stores only SHA-256 hashes. Invite URLs put the participant token in the URL fragment (`#invite=...`), which is not sent in HTTP requests or referrer headers. Clients should immediately read the fragment, remove it from browser history, and send the token in `Authorization: Bearer ...`. Never log or expose these tokens.

### Creating a meeting

```json
{
  "title": "CS Assignment Sprint",
  "purpose": "study",
  "startsAt": "2026-10-04T08:00:00Z",
  "endsAt": "2026-10-04T10:00:00Z",
  "durationMinutes": 120,
  "transportMode": "public_transport",
  "maxTravelMinutes": 90,
  "preferences": {
    "wheelchairAccessible": false,
    "openLate": false,
    "budgetFriendly": true
  },
  "organizerName": "Alex Chen",
  "invitees": ["Maya Patel", "Jordan Smith"]
}
```

For a custom purpose, set `"purpose": "custom"` and provide `"customPurpose"`. A meeting can contain up to 30 members. The `201` response includes meeting fields, one organizer token, and a participant-specific invite token/link for each named member.

### Responding with a location

```json
{
  "coordinates": { "latitude": -33.883, "longitude": 151.2 },
  "transportMode": "walking",
  "preferences": { "wheelchairAccessible": true }
}
```

Address text is not accepted or stored by the meeting API. The submitted coordinates are randomly displaced by 200–350 metres on the server, and only that approximate point is persisted or shared with meeting members. Clients must not include the original address in logs, analytics, or meeting metadata.

Recommendation candidates are ranked using `0.65 × longest member journey + 0.35 × average journey`; every member's duration and distance is retained with each venue so the UI can show travel burdens and fairness. The configured travel limit excludes candidates that exceed it. Re-running recommendations atomically replaces the previous candidate set and clears its votes.

### Meeting states

`collecting_responses → recommendations_ready → voting → finalized`

Only the organizer can create recommendations or finalize; only a participant who has submitted a response can vote. Finalization returns the selected candidate ID and the meeting exposes its venue and schedule in the normal read response for calendar integration.

If a member changes their response after recommendations or voting have started, the API clears the now-stale candidates and votes and returns the meeting to `collecting_responses`.

## Privacy and deployment notes

- `meeting_participants` stores no address string or exact submitted coordinate. Shared member map positions have a 200–350 metre random offset.
- Venue and map features are queried directly from the existing osm2pgsql tables; their schema and data are not modified. Address and contact fields are stripped from OSM properties before map features are returned. Meeting data requires an organizer or participant capability.
- Supabase secret credentials stay server-side. All meeting and OSM tables have RLS enabled, and `anon`/`authenticated` table access is revoked; the API uses atomic, service-role-only RPCs for multi-row creation and state transitions.
- The pre-auth `POST /api/meetings` endpoint is intentionally available without an account. Apply deployment-level IP/request rate limiting and abuse monitoring before exposing it publicly; rate limiting should not use user-supplied forwarding headers as trusted identity.
- Do not use the existing `/api/route` demo for group recommendations. The meeting recommendation service calls Valhalla's matrix endpoint directly so it can compare all members against many venues efficiently.
