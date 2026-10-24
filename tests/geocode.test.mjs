import { test } from "node:test";
import assert from "node:assert/strict";
import { POST } from "../.next/geocode-tests/app/api/geocode/route.js";
import { POST as reversePOST } from "../.next/geocode-tests/app/api/reverse-geocode/route.js";
import {
  geocodeLocation,
  MapboxRequestError,
  reverseGeocodeLocation,
} from "../.next/geocode-tests/lib/services/mapbox.js";
import {
  validateGeocodeRequest,
  validateReverseGeocodeRequest,
} from "../.next/geocode-tests/lib/validation/geocode.js";
const feature = (label = "Sydney", coordinates = [151.2093, -33.8688]) => ({
  type: "Feature", geometry: { type: "Point", coordinates }, properties: { full_address: label },
});
const collection = (features = []) => ({ type: "FeatureCollection", features });
const request = (body) => new Request("http://localhost/api/geocode", {
  method: "POST", body: typeof body === "string" ? body : JSON.stringify(body),
  headers: { "Content-Type": "application/json" },
});
const reverseRequest = (body) => new Request("http://localhost/api/reverse-geocode", {
  method: "POST", body: typeof body === "string" ? body : JSON.stringify(body),
  headers: { "Content-Type": "application/json" },
});
function configureToken(t) {
  const original = process.env.MAPBOX_ACCESS_TOKEN;
  process.env.MAPBOX_ACCESS_TOKEN = "test-token";
  t.after(() => {
    if (original === undefined) delete process.env.MAPBOX_ACCESS_TOKEN;
    else process.env.MAPBOX_ACCESS_TOKEN = original;
  });
}
test("validates query, limit and proximity boundaries", () => {
  for (const input of [null, [], {}, { query: " " }, { query: 3 }, { query: "Sydney; NSW" },
    { query: "x".repeat(257) }, { query: Array.from({ length: 21 }, (_, i) => `word${i}`).join(" ") },
    ...[0, 11, 1.5, "5"].map(limit => ({ query: "Sydney", limit })),
    ...[{ latitude: 91, longitude: 0 }, { latitude: 0, longitude: 181 },
      { latitude: NaN, longitude: 0 }, { latitude: 0, longitude: Infinity },
      { latitude: "0", longitude: 0 }].map(proximity => ({ query: "Sydney", proximity }))]) {
    assert.equal(validateGeocodeRequest(input).ok, false);
  }
  for (const limit of [1, 10]) {
    const result = validateGeocodeRequest({ query: " Sydney ", limit,
      proximity: { latitude: -90, longitude: 180 } });
    assert.equal(result.ok, true);
    assert.equal(result.data.query, "Sydney");
  }
  assert.equal(validateGeocodeRequest({ query: "x".repeat(256) }).ok, true);
});
test("validates reverse geocoding coordinates", () => {
  for (const input of [null, [], {}, { coordinates: null },
    { coordinates: { latitude: 91, longitude: 151 } },
    { coordinates: { latitude: -33, longitude: 181 } },
    { coordinates: { latitude: "-33", longitude: 151 } }]) {
    assert.equal(validateReverseGeocodeRequest(input).ok, false);
  }
  assert.deepEqual(
    validateReverseGeocodeRequest({
      coordinates: { latitude: -33.8688, longitude: 151.2093 },
    }),
    {
      ok: true,
      data: { coordinates: { latitude: -33.8688, longitude: 151.2093 } },
    },
  );
});
test("rejects invalid JSON/input before calling provider", async (t) => {
  t.mock.method(globalThis, "fetch", () => { throw Error("must not call provider"); });
  for (const body of ["{", { query: " " }, { query: "x".repeat(257) }]) {
    assert.equal((await POST(request(body))).status, 400);
  }
});
test("missing configuration returns safe HTTP 500", async (t) => {
  configureToken(t);
  delete process.env.MAPBOX_ACCESS_TOKEN;
  const response = await POST(request({ query: "Sydney" }));
  assert.equal(response.status, 500);
  assert.deepEqual(await response.json(), { error: "Geocoding service is not configured." });
});
test("preserves order and applies NSW-focused deliberate-search options", async (t) => {
  t.mock.method(globalThis, "fetch", async (url, options) => {
    const parsed = new URL(url);
    assert.equal(parsed.searchParams.get("q"), "Sydney");
    assert.equal(parsed.searchParams.get("limit"), "2");
    assert.equal(parsed.searchParams.get("proximity"), "151,-33");
    assert.equal(parsed.searchParams.get("country"), "au");
    assert.equal(parsed.searchParams.get("bbox"), "140.9993,-37.505,153.638,-28.157");
    assert.equal(parsed.searchParams.get("autocomplete"), "false");
    assert.equal(parsed.searchParams.get("permanent"), "false");
    assert.equal(options.cache, "no-store");
    return Response.json(collection([feature("First"), feature("Second")]));
  });
  const result = await geocodeLocation({ query: "Sydney", limit: 2,
    proximity: { latitude: -33, longitude: 151 } }, "test-token");
  assert.deepEqual(result.results.map(x => x.label), ["First", "Second"]);
  assert.deepEqual(result.results[0].coordinates, { latitude: -33.8688, longitude: 151.2093 });
});
test("reverse geocoding maps coordinates to the best readable result", async (t) => {
  t.mock.method(globalThis, "fetch", async (url, options) => {
    const parsed = new URL(url);
    assert.equal(parsed.pathname, "/search/geocode/v6/reverse");
    assert.equal(parsed.searchParams.get("longitude"), "151.2093");
    assert.equal(parsed.searchParams.get("latitude"), "-33.8688");
    assert.equal(parsed.searchParams.get("country"), "au");
    assert.equal(parsed.searchParams.has("bbox"), false);
    assert.equal(parsed.searchParams.get("permanent"), "false");
    assert.equal(options.cache, "no-store");
    return Response.json(collection([
      feature("Sydney Town Hall, Sydney NSW 2000"),
      feature("Sydney, New South Wales, Australia"),
    ]));
  });
  const result = await reverseGeocodeLocation({
    coordinates: { latitude: -33.8688, longitude: 151.2093 },
  }, "test-token");
  assert.equal(result.result.label, "Sydney Town Hall, Sydney NSW 2000");
  assert.deepEqual(result.result.coordinates, {
    latitude: -33.8688,
    longitude: 151.2093,
  });
});
test("reverse route rejects invalid input before calling provider", async (t) => {
  t.mock.method(globalThis, "fetch", () => { throw Error("must not call provider"); });
  for (const body of ["{", {}, { coordinates: { latitude: 91, longitude: 151 } }]) {
    assert.equal((await reversePOST(reverseRequest(body))).status, 400);
  }
});
test("reverse route returns null when Mapbox has no location", async (t) => {
  configureToken(t);
  t.mock.method(globalThis, "fetch", async () => Response.json(collection()));
  const response = await reversePOST(reverseRequest({
    coordinates: { latitude: -33.8688, longitude: 151.2093 },
  }));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), { result: null });
});
test("reverse route returns safe errors for configuration and provider failures", async (t) => {
  configureToken(t);
  delete process.env.MAPBOX_ACCESS_TOKEN;
  let response = await reversePOST(reverseRequest({
    coordinates: { latitude: -33.8688, longitude: 151.2093 },
  }));
  assert.equal(response.status, 500);

  process.env.MAPBOX_ACCESS_TOKEN = "test-token";
  t.mock.method(globalThis, "fetch", async () => new Response("private", { status: 429 }));
  response = await reversePOST(reverseRequest({
    coordinates: { latitude: -33.8688, longitude: 151.2093 },
  }));
  assert.equal(response.status, 502);
  assert.deepEqual(await response.json(), { error: "Geocoding provider request failed." });
});
test("fallback labels and optional identifiers", async (t) => {
  const candidate = feature();
  candidate.properties = { name_preferred: "Sydney", place_formatted: "NSW", mapbox_id: "id" };
  t.mock.method(globalThis, "fetch", async () => Response.json(collection([candidate])));
  const result = await geocodeLocation({ query: "Sydney" }, "test-token");
  assert.equal(result.results[0].label, "Sydney, NSW");
  assert.equal(result.results[0].sourceId, "id");
});
test("empty results return HTTP 200", async (t) => {
  configureToken(t);
  t.mock.method(globalThis, "fetch", async () => Response.json(collection()));
  const response = await POST(request({ query: "Sydney" }));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), { results: [] });
});
test("malformed provider data cannot masquerade as empty matches", async (t) => {
  let payload;
  t.mock.method(globalThis, "fetch", async () => Response.json(payload));
  for (payload of [null, {}, { features: [] }, collection([null]),
    collection([feature("Sydney", [181, 0])]), collection([feature("Sydney", [0, 91])]),
    collection([{ ...feature(), properties: { name: 42 } }]),
    collection([{ ...feature(), geometry: { type: "LineString", coordinates: [151, -33] } }]),
    collection([{ ...feature(), properties: {} }])]) {
    await assert.rejects(geocodeLocation({ query: "Sydney" }, "test-token"), MapboxRequestError);
  }
});
test("rejection, invalid JSON, malformed data and network errors return safe HTTP 502", async (t) => {
  configureToken(t);
  let implementation;
  t.mock.method(globalThis, "fetch", (...args) => implementation(...args));
  for (implementation of [async () => new Response("private-provider-body", { status: 429 }),
    async () => new Response("not json"), async () => { throw Error("test-token private-provider-body"); },
    async () => Response.json({})]) {
    const response = await POST(request({ query: "Sydney" }));
    assert.equal(response.status, 502);
    assert.deepEqual(await response.json(), { error: "Geocoding provider request failed." });
  }
});
test("10-second provider timeout returns HTTP 502", async (t) => {
  configureToken(t);
  t.mock.method(globalThis, "fetch", async (_url, { signal }) => new Promise((resolve, reject) => {
    signal.addEventListener("abort", () => reject(signal.reason), { once: true });
  }));
  const start = Date.now();
  const response = await POST(request({ query: "Sydney" }));
  assert.equal(response.status, 502);
  assert.ok(Date.now() - start >= 9_900);
  assert.ok(Date.now() - start < 15_000);
});
