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
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import type { Coordinates } from "@/types/location";
import { createMartinMapStyle, SYDNEY_CENTER, toLngLat } from "./maplibre";

const MapContext = createContext<MapLibreMap | null>(null);

type MapViewProps = {
  // Points kept in view. Memoise this so the camera only refits when they change.
  fitTo: Coordinates[];
  // Point to fly to whenever it changes. Ignored on first load so `fitTo` wins.
  focus?: Coordinates;
  padding?: number | PaddingOptions;
  children?: ReactNode;
};

const FOCUS_ZOOM = 13;

export function MapView({ fitTo, focus, padding = 60, children }: MapViewProps) {
  const [map, setMap] = useState<MapLibreMap | null>(null);
  const lastFocusRef = useRef<string | null>(null);
  const focusLatitude = focus?.latitude;
  const focusLongitude = focus?.longitude;

  const containerRef = useCallback((container: HTMLDivElement | null) => {
    if (!container) {
      return;
    }

    const instance = new MapLibreMap({
      container,
      style: createMartinMapStyle(),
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

  useEffect(() => {
    if (!map || focusLatitude === undefined || focusLongitude === undefined) {
      return;
    }

    const key = `${focusLatitude},${focusLongitude}`;
    const previousKey = lastFocusRef.current;
    lastFocusRef.current = key;

    if (previousKey === null || previousKey === key) {
      return;
    }

    map.flyTo({
      center: [focusLongitude, focusLatitude],
      zoom: Math.max(map.getZoom(), FOCUS_ZOOM),
      padding,
      essential: true,
    });
  }, [map, focusLatitude, focusLongitude, padding]);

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
