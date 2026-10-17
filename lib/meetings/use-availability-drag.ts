"use client";

import { useCallback, useEffect, useRef } from "react";

type Options = {
  selectedSlotIds: string[];
  onChange: (slotIds: string[]) => void;
  isEnabled: (slotId: string) => boolean;
};

export function useAvailabilityDrag({
  selectedSlotIds,
  onChange,
  isEnabled,
}: Options) {
  const selectedRef = useRef(selectedSlotIds);
  const dragRef = useRef<{ pointerId: number; selecting: boolean } | null>(null);
  const suppressClickRef = useRef(false);
  const clickResetRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    selectedRef.current = selectedSlotIds;
  }, [selectedSlotIds]);

  const applySelection = useCallback(
    (slotId: string, selecting: boolean) => {
      if (!isEnabled(slotId)) return;
      const selected = selectedRef.current;
      if (selected.includes(slotId) === selecting) return;
      const next = selecting
        ? [...selected, slotId]
        : selected.filter((id) => id !== slotId);
      selectedRef.current = next;
      onChange(next);
    },
    [isEnabled, onChange],
  );

  const onPointerDown = useCallback(
    (event: React.PointerEvent<HTMLButtonElement>, slotId: string) => {
      if (event.button !== 0 || !isEnabled(slotId)) return;
      if (clickResetRef.current) clearTimeout(clickResetRef.current);
      suppressClickRef.current = true;
      const selecting = !selectedRef.current.includes(slotId);
      dragRef.current = { pointerId: event.pointerId, selecting };
      applySelection(slotId, selecting);
    },
    [applySelection, isEnabled],
  );

  const onPointerEnter = useCallback(
    (event: React.PointerEvent<HTMLButtonElement>, slotId: string) => {
      const drag = dragRef.current;
      if (drag?.pointerId === event.pointerId && event.buttons !== 0) {
        applySelection(slotId, drag.selecting);
      }
    },
    [applySelection],
  );

  const onClick = useCallback(
    (slotId: string) => {
      if (suppressClickRef.current) {
        suppressClickRef.current = false;
        if (clickResetRef.current) clearTimeout(clickResetRef.current);
        clickResetRef.current = null;
        return;
      }
      applySelection(slotId, !selectedRef.current.includes(slotId));
    },
    [applySelection],
  );

  useEffect(() => {
    function finishPointer(event: PointerEvent) {
      if (dragRef.current?.pointerId !== event.pointerId) return;
      dragRef.current = null;
      clickResetRef.current = setTimeout(() => {
        suppressClickRef.current = false;
        clickResetRef.current = null;
      }, 0);
    }

    window.addEventListener("pointerup", finishPointer);
    window.addEventListener("pointercancel", finishPointer);
    return () => {
      window.removeEventListener("pointerup", finishPointer);
      window.removeEventListener("pointercancel", finishPointer);
      if (clickResetRef.current) clearTimeout(clickResetRef.current);
    };
  }, []);

  return { onPointerDown, onPointerEnter, onClick };
}
