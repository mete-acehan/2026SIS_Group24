"use client";

import { useEffect, useRef, useState } from "react";
import type {
  ExpressionSpecification,
  FilterSpecification,
  Map as MapLibreMap,
  Marker as MapLibreMarker,
  StyleSpecification,
  SymbolLayerSpecification,
} from "maplibre-gl";
import type { TransportMode } from "../types/travel";

type Coordinates = {
  latitude: number;
  longitude: number;
};

type Participant = {
  id: string;
  name: string;
  organizer: boolean;
  approximateLocation: Coordinates | null;
  transportMode: TransportMode | null;
};

type Recommendation = {
  id: string;
  rank: number;
  venue: {
    name: string;
    category: string;
    location: Coordinates;
  };
};

type MeetingMapProps = {
  participants: Participant[];
  recommendations: Recommendation[];
  selectedRecommendationId: string;
  onSelectRecommendation: (id: string) => void;
};

type RouteFeature = {
  type: "Feature";
  properties: {
    participantId: string;
    color: string;
  };
  geometry: {
    type: "LineString";
    coordinates: [number, number][];
  };
};

type RouteFeatureCollection = {
  type: "FeatureCollection";
  features: RouteFeature[];
};

const MEMBER_COLORS = ["#297b69", "#608ab6", "#a06caa", "#d0874f"];
const ROUTE_CONCURRENCY = 4;
const MINOR_ROAD_CLASSES = [
  "residential",
  "living_street",
  "unclassified",
  "service",
  "track",
];
const VALHALLA_COSTING: Record<TransportMode, "auto" | "bicycle" | "pedestrian" | "multimodal"> = {
  public_transport: "multimodal",
  walking: "pedestrian",
  driving: "auto",
  cycling: "bicycle",
};

function decodeValhallaShape(encoded: string): [number, number][] {
  const coordinates: [number, number][] = [];
  let index = 0;
  let latitude = 0;
  let longitude = 0;

  while (index < encoded.length) {
    const decodeDelta = () => {
      let result = 0;
      let shift = 0;
      let byte = 0;
      do {
        if (index >= encoded.length) throw new Error("Invalid Valhalla route shape.");
        byte = encoded.charCodeAt(index++) - 63;
        if (byte < 0 || byte > 63 || shift > 30) {
          throw new Error("Invalid Valhalla route shape.");
        }
        result |= (byte & 0x1f) << shift;
        shift += 5;
      } while (byte >= 0x20);
      return result & 1 ? ~(result >> 1) : result >> 1;
    };

    latitude += decodeDelta();
    longitude += decodeDelta();
    const point: [number, number] = [longitude / 1_000_000, latitude / 1_000_000];
    if (
      !Number.isFinite(point[0]) ||
      !Number.isFinite(point[1]) ||
      point[0] < -180 ||
      point[0] > 180 ||
      point[1] < -90 ||
      point[1] > 90
    ) {
      throw new Error("Valhalla returned coordinates outside the valid range.");
    }
    coordinates.push(point);
  }

  if (coordinates.length < 2) throw new Error("Valhalla returned an empty route shape.");
  return coordinates;
}

function emptyRouteFeatures(): RouteFeatureCollection {
  return { type: "FeatureCollection", features: [] };
}

async function getRouteFeatures(
  participant: Participant,
  destination: Coordinates,
  color: string,
  signal: AbortSignal,
): Promise<RouteFeature[]> {
  if (!participant.approximateLocation || !participant.transportMode) return [];
  const response = await fetch("/api/route", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      origin: {
        lat: participant.approximateLocation.latitude,
        lon: participant.approximateLocation.longitude,
      },
      destination: { lat: destination.latitude, lon: destination.longitude },
      mode: VALHALLA_COSTING[participant.transportMode],
    }),
    signal,
  });
  const result: unknown = await response.json();
  if (!response.ok) {
    const message =
      typeof result === "object" &&
      result !== null &&
      "error" in result &&
      typeof result.error === "string"
        ? result.error
        : "Valhalla could not calculate the route.";
    throw new Error(message);
  }
  if (
    typeof result !== "object" ||
    result === null ||
    !("trip" in result) ||
    typeof result.trip !== "object" ||
    result.trip === null ||
    !("legs" in result.trip) ||
    !Array.isArray(result.trip.legs)
  ) {
    throw new Error("Valhalla returned an invalid route response.");
  }

  const features = result.trip.legs.flatMap((leg): RouteFeature[] => {
    if (
      typeof leg !== "object" ||
      leg === null ||
      !("shape" in leg) ||
      typeof leg.shape !== "string"
    ) {
      return [];
    }
    return [{
      type: "Feature",
      properties: { participantId: participant.id, color },
      geometry: { type: "LineString", coordinates: decodeValhallaShape(leg.shape) },
    }];
  });
  if (features.length === 0) throw new Error("Valhalla returned no route geometry.");
  return features;
}

function createMapStyle(): StyleSpecification {
  const martinUrl = (
    process.env.NEXT_PUBLIC_MARTIN_TILE_URL ?? "http://localhost:3500"
  ).replace(/\/+$/, "");
  const attribution =
    process.env.NEXT_PUBLIC_MARTIN_ATTRIBUTION ?? "© OpenStreetMap contributors";
  const sources = {
    planet_osm_point: {
      type: "vector" as const,
      url: `${martinUrl}/planet_osm_point`,
      attribution,
    },
    planet_osm_line: {
      type: "vector" as const,
      url: `${martinUrl}/planet_osm_line`,
      attribution,
    },
    planet_osm_roads: {
      type: "vector" as const,
      url: `${martinUrl}/planet_osm_roads`,
      attribution,
    },
    planet_osm_polygon: {
      type: "vector" as const,
      url: `${martinUrl}/planet_osm_polygon`,
      attribution,
    },
    "member-routes": {
      type: "geojson" as const,
      data: emptyRouteFeatures(),
    },
  };

  const layers: StyleSpecification["layers"] = [
      {
        id: "map-background",
        type: "background",
        paint: { "background-color": "#edf1e9" },
      },
      {
        id: "osm-parks",
        type: "fill",
        source: "planet_osm_polygon",
        "source-layer": "planet_osm_polygon",
        filter: [
          "any",
          ["==", ["get", "leisure"], "park"],
          ["==", ["get", "leisure"], "garden"],
          ["==", ["get", "landuse"], "grass"],
          ["==", ["get", "landuse"], "forest"],
          ["==", ["get", "landuse"], "meadow"],
          ["==", ["get", "landuse"], "recreation_ground"],
        ],
        paint: { "fill-color": "#c9ddbd", "fill-opacity": 0.78 },
      },
      {
        id: "osm-water",
        type: "fill",
        source: "planet_osm_polygon",
        "source-layer": "planet_osm_polygon",
        filter: [
          "any",
          ["==", ["get", "natural"], "water"],
          ["has", "water"],
          ["==", ["get", "landuse"], "reservoir"],
        ],
        paint: { "fill-color": "#b9d8e1", "fill-opacity": 0.9 },
      },
      {
        id: "osm-buildings",
        type: "fill",
        source: "planet_osm_polygon",
        "source-layer": "planet_osm_polygon",
        minzoom: 13,
        filter: ["all", ["has", "building"], ["!=", ["get", "building"], "no"]],
        paint: {
          "fill-color": "#dedbd1",
          "fill-outline-color": "#d0cdc3",
          "fill-opacity": 0.72,
        },
      },
      {
        id: "osm-waterways",
        type: "line",
        source: "planet_osm_line",
        "source-layer": "planet_osm_line",
        minzoom: 10,
        filter: ["has", "waterway"],
        paint: {
          "line-color": "#a8ccd8",
          "line-width": ["interpolate", ["linear"], ["zoom"], 7, 0.6, 15, 2.2],
        },
      },
      {
        id: "osm-railways",
        type: "line",
        source: "planet_osm_line",
        "source-layer": "planet_osm_line",
        minzoom: 11,
        filter: ["has", "railway"],
        paint: {
          "line-color": "#a49d94",
          "line-width": ["interpolate", ["linear"], ["zoom"], 9, 0.7, 16, 2],
          "line-dasharray": [2, 1.5],
        },
      },
      {
        id: "osm-road-casing",
        type: "line",
        source: "planet_osm_roads",
        "source-layer": "planet_osm_roads",
        minzoom: 10,
        filter: [
          "all",
          ["has", "highway"],
          ["match", ["get", "highway"], MINOR_ROAD_CLASSES, false, true],
        ],
        paint: {
          "line-color": "#fffdf8",
          "line-width": [
            "interpolate",
            ["linear"],
            ["zoom"],
            5,
            ["match", ["get", "highway"], ["motorway", "trunk"], 1.5, 0.7],
            14,
            ["match", ["get", "highway"], ["motorway", "trunk"], 8, ["primary", "secondary"], 5, 2.5],
          ],
        },
      },
      {
        id: "osm-roads",
        type: "line",
        source: "planet_osm_roads",
        "source-layer": "planet_osm_roads",
        minzoom: 10,
        filter: [
          "all",
          ["has", "highway"],
          ["match", ["get", "highway"], MINOR_ROAD_CLASSES, false, true],
        ],
        paint: {
          "line-color": [
            "match",
            ["get", "highway"],
            ["motorway", "motorway_link", "trunk", "trunk_link"],
            "#e6ad78",
            ["primary", "primary_link"],
            "#edc990",
            ["secondary", "secondary_link", "tertiary", "tertiary_link"],
            "#f7e5bd",
            "#fffdf8",
          ],
          "line-width": [
            "interpolate",
            ["linear"],
            ["zoom"],
            5,
            ["match", ["get", "highway"], ["motorway", "trunk"], 1, 0.4],
            14,
            ["match", ["get", "highway"], ["motorway", "trunk"], 5.5, ["primary", "secondary"], 3.5, 1.5],
          ],
        },
      },
      {
        id: "osm-minor-road-casing",
        type: "line",
        source: "planet_osm_line",
        "source-layer": "planet_osm_line",
        minzoom: 13,
        filter: [
          "match",
          ["get", "highway"],
          MINOR_ROAD_CLASSES,
          true,
          false,
        ],
        paint: {
          "line-color": "#fffdf8",
          "line-width": ["interpolate", ["linear"], ["zoom"], 13, 3, 16, 5],
        },
      },
      {
        id: "osm-minor-roads",
        type: "line",
        source: "planet_osm_line",
        "source-layer": "planet_osm_line",
        minzoom: 13,
        filter: [
          "match",
          ["get", "highway"],
          MINOR_ROAD_CLASSES,
          true,
          false,
        ],
        paint: {
          "line-color": [
            "match",
            ["get", "highway"],
            "residential",
            "#d0c8b9",
            "living_street",
            "#c8bead",
            "service",
            "#c0b6a5",
            "#d4cdbc",
          ],
          "line-width": ["interpolate", ["linear"], ["zoom"], 13, 1.5, 16, 2.5],
        },
      },
      {
        id: "member-route-outline",
        type: "line",
        source: "member-routes",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": "#fffdf8",
          "line-width": 7,
          "line-opacity": 0.9,
        },
      },
      {
        id: "member-routes",
        type: "line",
        source: "member-routes",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": ["get", "color"],
          "line-width": 4,
          "line-opacity": 0.9,
        },
      },
      ...(["planet_osm_point", "planet_osm_polygon"] as const).flatMap(
        (source) => {
          const places = [
            { id: "city-town", minzoom: 5, values: ["city", "town"] },
            {
              id: "suburb-village",
              minzoom: 8,
              values: ["suburb", "borough", "village"],
            },
            {
              id: "neighbourhood-locality",
              minzoom: 11,
              values: ["neighbourhood", "locality", "hamlet"],
            },
          ];

          return places.map((place): SymbolLayerSpecification => ({
            id: `osm-place-${source}-${place.id}`,
            type: "symbol" as const,
            source,
            "source-layer": source,
            minzoom: place.minzoom,
            filter: [
              "all",
              ["has", "name"],
              ["match", ["get", "place"], place.values, true, false],
            ] as FilterSpecification,
            layout: {
              "text-field": ["get", "name"] as ExpressionSpecification,
              "text-font": ["Arial"],
              "text-size": [
                "interpolate",
                ["linear"],
                ["zoom"],
                place.minzoom,
                place.minzoom <= 5 ? 12 : 10,
                place.minzoom + 4,
                place.minzoom <= 5 ? 15 : 12,
              ] as ExpressionSpecification,
              "text-max-width": 9,
              "text-padding": 3,
              "text-letter-spacing": 0.04,
              "text-allow-overlap": false,
            },
            paint: {
              "text-color": "#526455",
              "text-halo-color": "#f7f7ef",
              "text-halo-width": 1.5,
              "text-halo-blur": 0.4,
            },
          }));
        },
      ),
      ...[
        { id: "major", minzoom: 10, classes: ["motorway", "trunk"] },
        { id: "primary", minzoom: 11, classes: ["primary"] },
        { id: "secondary", minzoom: 12, classes: ["secondary"] },
        {
          id: "tertiary",
          minzoom: 11,
          classes: ["tertiary", "unclassified"],
        },
        {
          id: "local",
          minzoom: 13,
          classes: ["residential", "living_street"],
        },
        { id: "service", minzoom: 15, classes: ["service"] },
      ].map((road): SymbolLayerSpecification => ({
        id: `osm-road-label-${road.id}`,
        type: "symbol" as const,
        source: "planet_osm_roads",
        "source-layer": "planet_osm_roads",
        minzoom: road.minzoom,
        filter: [
          "all",
          ["match", ["get", "highway"], road.classes, true, false],
          [
            "any",
            ["has", "name"],
            ["has", "ref"],
          ],
        ] as FilterSpecification,
        layout: {
          "symbol-placement": "line",
          "text-field": ["coalesce", ["get", "name"], ["get", "ref"]] as ExpressionSpecification,
          "text-font": ["Arial"],
          "text-size": [
            "interpolate",
            ["linear"],
            ["zoom"],
            road.minzoom,
            road.minzoom <= 7 ? 10 : 9,
            road.minzoom + 4,
            road.minzoom <= 7 ? 12 : 11,
          ] as ExpressionSpecification,
          "text-max-angle": 30,
          "text-padding": 2,
          "text-keep-upright": true,
          "text-allow-overlap": false,
        },
        paint: {
          "text-color": "#666052",
          "text-halo-color": "#fffdf8",
          "text-halo-width": 1.5,
        },
      })),
      {
        id: "osm-place-amenity-labels",
        type: "symbol",
        source: "planet_osm_point",
        "source-layer": "planet_osm_point",
        minzoom: 14,
        filter: [
          "all",
          ["has", "name"],
          ["any", ["has", "amenity"], ["has", "shop"], ["has", "tourism"]],
        ],
        layout: {
          "text-field": ["get", "name"] as ExpressionSpecification,
          "text-font": ["Arial"],
          "text-size": 10,
          "text-offset": [0, 0.8],
          "text-anchor": "top",
          "text-max-width": 8,
          "text-padding": 2,
          "text-allow-overlap": false,
        },
        paint: {
          "text-color": "#69756a",
          "text-halo-color": "#fffdf8",
          "text-halo-width": 1.4,
        },
      },
    ];

  return {
    version: 8,
    sources,
    layers,
  };
}

export default function MeetingMap({
  participants,
  recommendations,
  selectedRecommendationId,
  onSelectRecommendation,
}: MeetingMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const maplibreRef = useRef<typeof import("maplibre-gl") | null>(null);
  const markersRef = useRef<MapLibreMarker[]>([]);
  const lastFitKeyRef = useRef("");
  const [mapLoaded, setMapLoaded] = useState(false);
  const [mapError, setMapError] = useState("");
  const [routeStatus, setRouteStatus] = useState<{
    recommendationId: string;
    status: "loading" | "error";
  } | null>(null);

  useEffect(() => {
    let active = true;
    let map: MapLibreMap | null = null;

    async function initializeMap() {
      if (!containerRef.current) return;
      try {
        const maplibre = await import("maplibre-gl");
        if (!active || !containerRef.current) return;
        maplibre.setWorkerUrl("/maplibre-gl-worker.mjs");
        maplibreRef.current = maplibre;
        map = new maplibre.Map({
          container: containerRef.current,
          style: createMapStyle(),
          center: [151.2093, -33.8688],
          zoom: 11,
          minZoom: 3,
          maxZoom: 19,
          attributionControl: false,
        });
        mapRef.current = map;
        map.addControl(new maplibre.NavigationControl({ showCompass: false }), "top-right");
        map.addControl(new maplibre.AttributionControl({ compact: true }), "bottom-right");
        map.once("style.load", () => {
          if (active) setMapLoaded(true);
        });
        map.on("error", (event) => {
          if (event.error && active) {
            console.error("MapLibre reported a rendering error:", event.error.message);
            setMapError("Map content could not be loaded. Check the browser console and Network panel for details.");
          }
        });
      } catch (error) {
        console.error("MapLibre map initialization failed:", error);
        if (active) setMapError("The interactive map could not be initialized.");
      }
    }

    void initializeMap();
    return () => {
      active = false;
      markersRef.current.forEach((marker) => marker.remove());
      markersRef.current = [];
      map?.remove();
      mapRef.current = null;
      maplibreRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const maplibre = maplibreRef.current;
    if (!map || !maplibre || !mapLoaded) return;

    const controller = new AbortController();
    const source = map.getSource("member-routes");
    if (!(source instanceof maplibre.GeoJSONSource)) {
      console.error("The member route GeoJSON source is unavailable.");
      return () => controller.abort();
    }
    const routeSource = source;
    routeSource.setData(emptyRouteFeatures());

    const recommendation = recommendations.find(
      (candidate) => candidate.id === selectedRecommendationId,
    );
    const participantsWithLocations = participants.filter(
      (participant) => participant.approximateLocation,
    );
    if (!recommendation || participantsWithLocations.length === 0) {
      return () => controller.abort();
    }
    const destination = recommendation.venue.location;

    let hasErrors = participantsWithLocations.some(
      (participant) => !participant.transportMode,
    );
    const features: RouteFeature[] = [];

    async function loadRoutes() {
      await Promise.resolve();
      if (controller.signal.aborted) return;
      setRouteStatus({
        recommendationId: selectedRecommendationId,
        status: "loading",
      });
      for (let offset = 0; offset < participantsWithLocations.length; offset += ROUTE_CONCURRENCY) {
        const batch = participantsWithLocations.slice(offset, offset + ROUTE_CONCURRENCY);
        const results = await Promise.all(
          batch.map(async (participant) => {
            try {
              return {
                participant,
                features: await getRouteFeatures(
                  participant,
                  destination,
                  MEMBER_COLORS[
                    participants.indexOf(participant) % MEMBER_COLORS.length
                  ],
                  controller.signal,
                ),
                error: null,
              };
            } catch (error) {
              return {
                participant,
                features: [],
                error,
              };
            }
          }),
        );
        if (controller.signal.aborted) return;

        for (const result of results) {
          features.push(...result.features);
          if (result.error) {
            hasErrors = true;
            console.error(
              `Could not calculate a route for participant ${result.participant.id}:`,
              result.error,
            );
          }
        }
        routeSource.setData({ type: "FeatureCollection", features: [...features] });
      }
      if (!controller.signal.aborted) {
        setRouteStatus(
          hasErrors
            ? { recommendationId: selectedRecommendationId, status: "error" }
            : null,
        );
      }
    }

    void loadRoutes().catch((error: unknown) => {
      if (controller.signal.aborted) return;
      console.error("Could not render Valhalla routes:", error);
      setRouteStatus({
        recommendationId: selectedRecommendationId,
        status: "error",
      });
    });
    return () => controller.abort();
  }, [mapLoaded, participants, recommendations, selectedRecommendationId]);

  useEffect(() => {
    const map = mapRef.current;
    const maplibre = maplibreRef.current;
    if (!map || !maplibre || !mapLoaded) return;

    markersRef.current.forEach((marker) => marker.remove());
    markersRef.current = [];

    participants.forEach((participant, index) => {
      if (!participant.approximateLocation) return;
      const element = document.createElement("div");
      element.className = "map-member-marker";
      element.style.setProperty("--marker-color", MEMBER_COLORS[index % MEMBER_COLORS.length]);
      const initials = document.createElement("span");
      initials.textContent = participant.name.charAt(0).toUpperCase();
      initials.style.transform = "rotate(45deg)";
      element.append(initials);
      element.title = `${participant.name}${participant.organizer ? " · host" : ""} · approximate location`;
      element.setAttribute("role", "img");
      element.setAttribute("aria-label", element.title);

      markersRef.current.push(
        new maplibre.Marker({ element, anchor: "bottom" })
          .setLngLat([
            participant.approximateLocation.longitude,
            participant.approximateLocation.latitude,
          ])
          .addTo(map),
      );
    });

    recommendations.forEach((recommendation) => {
      const element = document.createElement("button");
      const selected = recommendation.id === selectedRecommendationId;
      element.type = "button";
      element.className = `map-venue-marker${selected ? " is-selected" : ""}${recommendation.rank === 1 ? " is-fairest" : ""}`;
      element.textContent = String(recommendation.rank);
      element.title = `${recommendation.venue.name} · recommendation ${recommendation.rank}`;
      element.setAttribute(
        "aria-label",
        `Recommendation ${recommendation.rank}: ${recommendation.venue.name}`,
      );
      element.addEventListener("click", () => onSelectRecommendation(recommendation.id));
      markersRef.current.push(
        new maplibre.Marker({ element, anchor: "bottom" })
          .setLngLat([
            recommendation.venue.location.longitude,
            recommendation.venue.location.latitude,
          ])
          .addTo(map),
      );
    });

    const locations = [
      ...participants.flatMap((participant) =>
        participant.approximateLocation ? [participant.approximateLocation] : [],
      ),
      ...recommendations.map((recommendation) => recommendation.venue.location),
    ];
    const fitKey = locations
      .map((location) => `${location.latitude},${location.longitude}`)
      .join("|");
    if (locations.length > 1 && fitKey !== lastFitKeyRef.current) {
      const bounds = new maplibre.LngLatBounds();
      locations.forEach((location) => bounds.extend([location.longitude, location.latitude]));
      map.fitBounds(bounds, { padding: 76, maxZoom: 14, duration: 650 });
      lastFitKeyRef.current = fitKey;
    } else if (locations.length === 1 && fitKey !== lastFitKeyRef.current) {
      map.easeTo({
        center: [locations[0].longitude, locations[0].latitude],
        zoom: 13,
        duration: 650,
      });
      lastFitKeyRef.current = fitKey;
    }
  }, [
    mapLoaded,
    participants,
    recommendations,
    selectedRecommendationId,
    onSelectRecommendation,
  ]);

  return (
    <div className="map-canvas-wrap">
      <div className="map-canvas" ref={containerRef} />
      {!mapLoaded && !mapError && (
        <div className="map-loading" aria-live="polite">
          <span className="loading-spinner" />
          <span>Loading map</span>
        </div>
      )}
      {mapError && <div className="map-error" role="status">{mapError}</div>}
      {recommendations.length > 0 && (
        <div className="map-focus-label">
          <span className="map-focus-sparkle">✦</span>
          {recommendations.length} fair {recommendations.length === 1 ? "match" : "matches"}
        </div>
      )}
      {routeStatus?.recommendationId === selectedRecommendationId && (
        <div className="map-route-status" role="status" aria-live="polite">
          {routeStatus.status === "loading"
            ? "Calculating travel routes…"
            : "Some travel routes could not be loaded."}
        </div>
      )}
    </div>
  );
}
