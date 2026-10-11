import { setWorkerUrl } from "maplibre-gl";
import type { Coordinates } from "@/types/location";

export { createMartinMapStyle } from "./map-style";

export const SYDNEY_CENTER: [number, number] = [151.2093, -33.8688];

// The integration build copies the installed worker into public before
// development, builds, and production startup.
setWorkerUrl("/maplibre-gl-worker.mjs");

export function toLngLat({ latitude, longitude }: Coordinates): [number, number] {
  return [longitude, latitude];
}
