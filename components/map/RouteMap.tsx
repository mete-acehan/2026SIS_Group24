"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { LngLatBounds, Map as MapLibreMap, Marker, NavigationControl } from "maplibre-gl";
import { useEffect, useRef } from "react";
import { createMartinMapStyle } from "./maplibre";

const ROUTE_SOURCE_ID = "route";
const ROUTE_LAYER_ID = "route-line";

export type RoutePoint = {
  lat: number;
  lon: number;
};

type RouteMapProps = {
  origin: RoutePoint;
  destination: RoutePoint;
  route?: RoutePoint[];
};

export default function RouteMap({ origin, destination, route }: RouteMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;

    if (!container) {
      return;
    }

    const map = new MapLibreMap({
      container,
      style: createMartinMapStyle(),
      center: toLngLat(origin),
      zoom: 12,
      attributionControl: { compact: true },
    });
    map.addControl(new NavigationControl({ showCompass: false }), "bottom-right");

    new Marker({ color: "#16a34a" }).setLngLat(toLngLat(origin)).addTo(map);
    new Marker({ color: "#dc2626" }).setLngLat(toLngLat(destination)).addTo(map);

    map.on("load", () => {
      map.addSource(ROUTE_SOURCE_ID, {
        type: "geojson",
        data: {
          type: "Feature",
          properties: {},
          geometry: {
            type: "LineString",
            coordinates:
              route && route.length > 1
                ? route.map(toLngLat)
                : [toLngLat(origin), toLngLat(destination)],
          },
        },
      });
      map.addLayer({
        id: ROUTE_LAYER_ID,
        type: "line",
        source: ROUTE_SOURCE_ID,
        layout: { "line-cap": "round" },
        paint: { "line-color": "#3b82f6", "line-width": 4 },
      });
    });

    const bounds = new LngLatBounds();
    [origin, destination, ...(route ?? [])].forEach((point) =>
      bounds.extend(toLngLat(point)),
    );
    map.fitBounds(bounds, { padding: 60, maxZoom: 15, duration: 0 });

    return () => map.remove();
  }, [origin, destination, route]);

  return <div ref={containerRef} style={{ width: "100%", height: "100%" }} />;
}

function toLngLat({ lat, lon }: RoutePoint): [number, number] {
  return [lon, lat];
}
