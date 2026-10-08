"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import {
  LngLatBounds,
  Map as MapLibreMap,
  Marker,
  NavigationControl,
  type PaddingOptions,
} from "maplibre-gl";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import type { Coordinates } from "@/types/location";
import { BASEMAP_STYLE_URL, SYDNEY_CENTER, toLngLat } from "./maplibre";

const MapContext = createContext<MapLibreMap | null>(null);

type MapViewProps = {
  // Points kept in view. Memoise this so the camera only refits when they change.
  fitTo: Coordinates[];
  padding?: number | PaddingOptions;
  children?: ReactNode;
};

export function MapView({ fitTo, padding = 60, children }: MapViewProps) {
  const [map, setMap] = useState<MapLibreMap | null>(null);

  const containerRef = useCallback((container: HTMLDivElement | null) => {
    if (!container) {
      return;
    }

    const instance = new MapLibreMap({
      container,
      style: BASEMAP_STYLE_URL,
      center: SYDNEY_CENTER,
      zoom: 10,
      attributionControl: { compact: true },
    });
    instance.addControl(new NavigationControl({ showCompass: false }), "bottom-right");
    setMap(instance);

    return () => {
      instance.remove();
      setMap(null);
    };
  }, []);

  useEffect(() => {
    if (!map || fitTo.length === 0) {
      return;
    }

    const bounds = new LngLatBounds();
    fitTo.forEach((point) => bounds.extend(toLngLat(point)));
    map.fitBounds(bounds, { padding, maxZoom: 14 });
  }, [map, fitTo, padding]);

  // MapLibre sets `position: relative` on its container, so position a wrapper.
  return (
    <MapContext.Provider value={map}>
      <div className="absolute inset-0">
        <div ref={containerRef} className="h-full w-full" />
      </div>
      {children}
    </MapContext.Provider>
  );
}

// Pins React content to a map position; must be rendered inside <MapView>.
export function MapMarker({ coordinates, children }: { coordinates: Coordinates; children: ReactNode }) {
  const map = useContext(MapContext);
  const [element] = useState(() => document.createElement("div"));
  const { latitude, longitude } = coordinates;

  useEffect(() => {
    if (!map) {
      return;
    }

    const marker = new Marker({ element }).setLngLat([longitude, latitude]).addTo(map);
    return () => {
      marker.remove();
    };
  }, [map, element, latitude, longitude]);

  return createPortal(children, element);
}
