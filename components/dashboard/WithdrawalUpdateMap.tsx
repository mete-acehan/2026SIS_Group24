"use client";
 
import { useMemo } from "react";
 
import { MapMarker, MapView } from "@/components/map/MapView";
import type { MockWithdrawalUpdate } from "@/lib/meetings/mock-withdrawal-update";
import type { Coordinates } from "@/types/location";
 
export function WithdrawalUpdateMap({
  update,
}: {
  update: MockWithdrawalUpdate;
}) {
  const fitTo = useMemo(() => {
    const coordinates: Coordinates[] = update.remainingMembers.flatMap((member) =>
      member.coordinates ? [member.coordinates] : [],
    );
    if (update.midpoint) coordinates.push(update.midpoint);
    coordinates.push(...update.venueRecommendations.map((venue) => venue.coordinates));
    return coordinates;
  }, [update]);
 
  return (
    <MapView fitTo={fitTo} padding={48}>
      {update.remainingMembers.map((member) =>
        member.coordinates ? (
          <MapMarker key={member.id} coordinates={member.coordinates}>
            <span
              aria-label={`Remaining member: ${member.name}`}
              title={`Remaining member: ${member.name}`}
              className="grid size-9 place-items-center rounded-full border-2 border-white bg-blue-600 px-1 text-xs font-semibold text-white shadow"
            >
              {member.name
                .split(/\s+/)
                .map((part) => part[0])
                .join("")
                .slice(0, 2)
                .toUpperCase()}
            </span>
          </MapMarker>
        ) : null,
      )}
      {update.midpoint ? (
        <MapMarker coordinates={update.midpoint}>
          <span
            aria-label="Mock recalculated midpoint"
            title="Mock recalculated midpoint"
            className="grid size-8 place-items-center rounded-full border-2 border-white bg-amber-500 text-xs font-bold text-white shadow"
          >
            M
          </span>
        </MapMarker>
      ) : null}
      {update.venueRecommendations.map((venue, index) => (
        <MapMarker key={venue.id} coordinates={venue.coordinates}>
          <span
            aria-label={venue.name}
            title={venue.name}
            className="grid size-8 place-items-center rounded-full border-2 border-white bg-rose-600 text-xs font-semibold text-white shadow"
          >
            {index + 1}
          </span>
        </MapMarker>
      ))}
    </MapView>
  );
}