import type { ReactNode } from "react";

import { MeetupFlowProvider } from "./_state/MeetupFlowProvider";

export default function MeetupsLayout({ children }: { children: ReactNode }) {
  return <MeetupFlowProvider>{children}</MeetupFlowProvider>;
}
