"use client";

import { useMemo } from "react";

import { MapMarker, MapView } from "@/components/map/MapView";
import type { PrototypeParticipant, Recommendation } from "@/types/prototype";

import { Avatar } from "./prototype-ui";

const MAP_PADDING = { top: 104, bottom: 88, left: 48, right: 48 };

type RecommendationsMapProps = {
  participants: PrototypeParticipant[];
  recommendations: Recommendation[];
  selectedId: string;
  onSelect: (recommendationId: string) => void;
};

export default function RecommendationsMap({ participants, recommendations, selectedId, onSelect }: RecommendationsMapProps) {
  const locatedParticipants = useMemo(
    () => participants.filter((participant) => participant.coordinates !== null),
    [participants],
  );
  const fitTo = useMemo(
    () =>
      [
        ...recommendations.map((item) => item.coordinates),
        ...locatedParticipants.flatMap((item) =>
          item.coordinates ? [item.coordinates] : [],
        ),
      ],
    [locatedParticipants, recommendations],
  );

  return (
    <MapView fitTo={fitTo} padding={MAP_PADDING}>
      {recommendations.map((venue) => (
        <MapMarker key={venue.venueId} coordinates={venue.coordinates}>
          <button
            type="button"
            onClick={() => onSelect(venue.venueId)}
            title={venue.name}
            className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border-2 bg-white shadow ${
              selectedId === venue.venueId ? "border-blue-600" : "border-zinc-400"
            }`}
            aria-label={`Select ${venue.name}`}
          >
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                selectedId === venue.venueId ? "bg-blue-600" : "bg-zinc-400"
              }`}
            />
          </button>
        </MapMarker>
      ))}
      {locatedParticipants.map((member) =>
        member.coordinates ? (
          <MapMarker key={member.id} coordinates={member.coordinates}>
            <span
              title={`${member.name} · ${member.origin}`}
              className="block rounded-full shadow ring-2 ring-white"
            >
              <Avatar participant={member} size="sm" />
            </span>
          </MapMarker>
        ) : null,
      )}
    </MapView>
  );
}
