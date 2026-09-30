import type { Coordinates } from "./shared";

const EARTH_RADIUS_METERS = 6_371_000;
const MIN_OFFSET_METERS = 200;
const MAX_OFFSET_METERS = 350;

export function obfuscateCoordinates(origin: Coordinates): Coordinates {
  const bearing = Math.random() * Math.PI * 2;
  const radius =
    MIN_OFFSET_METERS +
    Math.sqrt(Math.random()) * (MAX_OFFSET_METERS - MIN_OFFSET_METERS);
  const angularDistance = radius / EARTH_RADIUS_METERS;
  const latitude = (origin.latitude * Math.PI) / 180;
  const longitude = (origin.longitude * Math.PI) / 180;

  const shiftedLatitude = Math.asin(
    Math.sin(latitude) * Math.cos(angularDistance) +
      Math.cos(latitude) * Math.sin(angularDistance) * Math.cos(bearing),
  );
  const shiftedLongitude =
    longitude +
    Math.atan2(
      Math.sin(bearing) * Math.sin(angularDistance) * Math.cos(latitude),
      Math.cos(angularDistance) - Math.sin(latitude) * Math.sin(shiftedLatitude),
    );

  return {
    latitude: (shiftedLatitude * 180) / Math.PI,
    longitude: (((shiftedLongitude * 180) / Math.PI + 540) % 360) - 180,
  };
}
