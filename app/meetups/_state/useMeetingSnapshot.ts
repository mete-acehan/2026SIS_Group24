"use client";

import { useCallback, useEffect, useState } from "react";

import {
  meetingRequest,
  type MeetingData,
} from "@/lib/meetings/client";

import { useMeetupFlow } from "./MeetupFlowProvider";

export function useMeetingSnapshot() {
  const { session, sessionReady } = useMeetupFlow();
  const [data, setData] = useState<MeetingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    if (!session) return;
    try {
      const response = await meetingRequest<MeetingData>(
        `/api/meetings/${encodeURIComponent(session.meetingId)}`,
        session.organizerInvite.inviteToken,
      );
      setData(response);
      setError("");
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Meeting data could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => {
    if (!sessionReady) return;
    if (!session) return;
    const initialLoad = window.setTimeout(() => void refresh(), 0);
    const timer = window.setInterval(() => void refresh(), 10_000);
    return () => {
      window.clearTimeout(initialLoad);
      window.clearInterval(timer);
    };
  }, [refresh, session, sessionReady]);

  return { data, loading: !sessionReady || (Boolean(session) && loading), error, refresh };
}
