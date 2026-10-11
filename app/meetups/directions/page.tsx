"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { MeetupHeader } from "../_components/meetup-header";
import { useMeetupFlow } from "../_state/MeetupFlowProvider";

export default function DirectionsPage() {
  const router = useRouter();
  const { session, sessionReady } = useMeetupFlow();

  useEffect(() => {
    if (sessionReady && session) {
      router.replace(`/meetings/${encodeURIComponent(session.meetingId)}/directions`);
    }
  }, [router, session, sessionReady]);

  return (
    <div className="min-h-screen bg-zinc-50">
      <MeetupHeader backHref="/meetups/confirmed" />
      <main className="mx-auto max-w-xl px-5 py-12 text-center">
        <p role="status" className="text-zinc-600">
          {sessionReady
            ? "Open your personal meeting invitation to access private directions."
            : "Opening private directions…"}
        </p>
      </main>
    </div>
  );
}
