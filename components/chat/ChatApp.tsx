"use client";

import { DesktopView } from "@/components/layout/DesktopView";
import type { Topic } from "@/lib/topics";
import { MobileView } from "./MobileView";
import { useChatFlow } from "./useChatFlow";
import { useMediaQuery } from "./useMediaQuery";

export type ChatAppProps = {
  /** This week's portion, for the first chip. */
  weekly: Topic | null;
};

/** Width at which the app switches from the phone chat to the desktop split view. */
export const DESKTOP_QUERY = "(min-width: 768px)";

/** One chat state, two layouts: phone chat, or desktop split view with version history. */
export function ChatApp({ weekly }: ChatAppProps) {
  const flow = useChatFlow();
  const wide = useMediaQuery(DESKTOP_QUERY);
  return wide ? <DesktopView flow={flow} weekly={weekly} /> : <MobileView flow={flow} weekly={weekly} />;
}
