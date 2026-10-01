"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import {
  getVersion,
  LngLatBounds,
  Map as MapLibreMap,
  Marker,
  NavigationControl,
  setWorkerUrl,
  type GeoJSONSource,
} from "maplibre-gl";
import { useEffect, useRef } from "react";
import type { AvatarTone } from "@/types/dashboard";
import type { Coordinates } from "@/types/location";

// Free CARTO basemaps built on OpenStreetMap data; no API key required.
const LIGHT_STYLE_URL = "https://basemaps.cartocdn.com/gl/positron-gl-style/style.json";
const DARK_STYLE_URL = "https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json";
const SYDNEY_CENTER: [number, number] = [151.2093, -33.8688];
const ROUTES_SOURCE_ID = "member-routes";
const ROUTES_LAYER_ID = "member-routes-line";

// MapLibre resolves its web worker relative to its own module URL, which
// breaks once bundled. Load the worker for the installed version from a CDN.
setWorkerUrl(`https://unpkg.com/maplibre-gl@${getVersion()}/dist/maplibre-gl-worker.mjs`);

const MEMBER_TONE_CLASSES: Record<AvatarTone, string> = {
  blue: "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300",
  indigo: "bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300",
  rose: "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300",
  green: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
  amber: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
  slate: "bg-slate-100 text-slate-600 dark:bg-slate-900 dark:text-slate-300",
};

export type MapFocus = "venue" | "members";

export type MapMember = {
  id: string;
  name: string;
  initials: string;
  avatarTone: AvatarTone;
  coordinates: Coordinates;
};

export type MapVenue = {
  id: string;
  rank: number;
  name: string;
  coordinates: Coordinates;
};

type MeetupMapProps = {
  members: MapMember[];
  venues: MapVenue[];
  selectedVenueId: string;
  // "venue" shows each member's journey to the selected venue;
  // "members" shows only where everyone is starting from.
  focus: MapFocus;
  onSelectVenue: (venueId: string) => void;
};

type RouteCollection = {
  type: "FeatureCollection";
  features: {
    type: "Feature";
    properties: { memberId: string };
    geometry: { type: "LineString"; coordinates: [number, number][] };
  }[];
};

export default function MeetupMap({
  members,
  venues,
  selectedVenueId,
  focus,
  onSelectVenue,
}: MeetupMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const routesRef = useRef<RouteCollection>(emptyRoutes());
  const onSelectVenueRef = useRef(onSelectVenue);

  useEffect(() => {
    onSelectVenueRef.current = onSelectVenue;
  }, [onSelectVenue]);

  useEffect(() => {
    const container = containerRef.current;

    if (!container) {
      return;
    }

    const darkScheme = window.matchMedia("(prefers-color-scheme: dark)");
    const map = new MapLibreMap({
      container,
      style: darkScheme.matches ? DARK_STYLE_URL : LIGHT_STYLE_URL,
      center: SYDNEY_CENTER,
      zoom: 10,
      attributionControl: { compact: true },
    });
    map.addControl(new NavigationControl({ showCompass: false }), "bottom-right");

    // Custom sources/layers are dropped whenever the style is replaced.
    map.on("style.load", () => addRoutesLayer(map, routesRef.current));

    const handleSchemeChange = (event: MediaQueryListEvent) => {
      map.setStyle(event.matches ? DARK_STYLE_URL : LIGHT_STYLE_URL, { diff: false });
    };
    darkScheme.addEventListener("change", handleSchemeChange);
    mapRef.current = map;

    return () => {
      darkScheme.removeEventListener("change", handleSchemeChange);
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const selectedVenue = venues.find((venue) => venue.id === selectedVenueId);
    routesRef.current =
      focus === "venue" && selectedVenue
        ? buildRoutes(members, selectedVenue)
        : emptyRoutes();
    mapRef.current?.getSource<GeoJSONSource>(ROUTES_SOURCE_ID)?.setData(routesRef.current);
  }, [members, venues, selectedVenueId, focus]);

  useEffect(() => {
    const map = mapRef.current;

    if (!map) {
      return;
    }

    const visibleVenues =
      focus === "venue" ? venues : venues.filter((venue) => venue.id === selectedVenueId);
    // Add the selected venue last so it renders above the others.
    const orderedVenues = [...visibleVenues].sort(
      (a, b) => Number(a.id === selectedVenueId) - Number(b.id === selectedVenueId),
    );
    const markers = [
      ...members.map((member) =>
        new Marker({ element: createMemberElement(member) })
          .setLngLat(toLngLat(member.coordinates))
          .addTo(map),
      ),
      ...orderedVenues.map((venue) => {
        const element = createVenueElement(venue, venue.id === selectedVenueId);
        element.addEventListener("click", () => onSelectVenueRef.current(venue.id));

        return new Marker({ element })
          .setLngLat(toLngLat(venue.coordinates))
          .addTo(map);
      }),
    ];

    return () => markers.forEach((marker) => marker.remove());
  }, [members, venues, selectedVenueId, focus]);

  useEffect(() => {
    const map = mapRef.current;
    const selectedVenue = venues.find((venue) => venue.id === selectedVenueId);

    if (!map) {
      return;
    }

    const points = members.map((member) => member.coordinates);

    if (focus === "venue" && selectedVenue) {
      points.push(selectedVenue.coordinates);
    }

    if (points.length === 0) {
      return;
    }

    const bounds = new LngLatBounds();
    points.forEach((point) => bounds.extend(toLngLat(point)));
    map.fitBounds(bounds, { padding: 72, maxZoom: 14 });
  }, [members, venues, selectedVenueId, focus]);

  // MapLibre sets `position: relative` on its container, so position a wrapper.
  return (
    <div className="absolute inset-0">
      <div ref={containerRef} className="h-full w-full" />
    </div>
  );
}

function addRoutesLayer(map: MapLibreMap, routes: RouteCollection) {
  if (!map.getSource(ROUTES_SOURCE_ID)) {
    map.addSource(ROUTES_SOURCE_ID, { type: "geojson", data: routes });
  }

  if (!map.getLayer(ROUTES_LAYER_ID)) {
    map.addLayer({
      id: ROUTES_LAYER_ID,
      type: "line",
      source: ROUTES_SOURCE_ID,
      layout: { "line-cap": "round" },
      paint: {
        "line-color": "#3b82f6",
        "line-opacity": 0.7,
        "line-width": 2,
        "line-dasharray": [2, 2],
      },
    });
  }
}

function buildRoutes(members: MapMember[], venue: MapVenue): RouteCollection {
  return {
    type: "FeatureCollection",
    features: members.map((member) => ({
      type: "Feature",
      properties: { memberId: member.id },
      geometry: {
        type: "LineString",
        coordinates: [toLngLat(member.coordinates), toLngLat(venue.coordinates)],
      },
    })),
  };
}

function emptyRoutes(): RouteCollection {
  return { type: "FeatureCollection", features: [] };
}

function createMemberElement(member: MapMember): HTMLElement {
  const element = document.createElement("div");
  element.className = `flex h-9 w-9 items-center justify-center rounded-full border-2 border-white text-xs font-medium shadow-sm dark:border-zinc-950 ${MEMBER_TONE_CLASSES[member.avatarTone]}`;
  element.textContent = member.initials;
  element.title = member.name;

  return element;
}

function createVenueElement(venue: MapVenue, selected: boolean): HTMLElement {
  const element = document.createElement("button");
  element.type = "button";
  element.title = venue.name;
  element.setAttribute("aria-label", `Select ${venue.name}`);

  if (selected) {
    element.className =
      "flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-2 border-blue-600 bg-white shadow-md dark:bg-zinc-950";
    const dot = document.createElement("span");
    dot.className = "h-2.5 w-2.5 rounded-full bg-blue-600";
    element.append(dot);
  } else {
    element.className =
      "flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-zinc-300 bg-white text-[11px] font-semibold text-zinc-600 shadow-sm hover:border-blue-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300";
    element.textContent = String(venue.rank);
  }

  return element;
}

function toLngLat({ latitude, longitude }: Coordinates): [number, number] {
  return [longitude, latitude];
}
