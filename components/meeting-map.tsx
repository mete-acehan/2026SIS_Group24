"use client";

import { useEffect, useRef, useState } from "react";
import type {
  Map as MapLibreMap,
  Marker as MapLibreMarker,
} from "maplibre-gl";
import type { TransportMode } from "../types/travel";
import { createMartinMapStyle } from "./map/map-style";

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
          style: createMartinMapStyle(),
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
