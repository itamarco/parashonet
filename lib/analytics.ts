import type { OverridedMixpanel } from "mixpanel-browser";
import { logError } from "@/lib/logger";

/**
 * Product analytics (Mixpanel). Off when NEXT_PUBLIC_MIXPANEL_TOKEN is empty.
 * The SDK loads lazily; events tracked before it loads wait in a queue.
 * Send only ids, counts and fixed labels: never chat text or free-text topics.
 */

export type AnalyticsEvent =
  | "Topic Submitted"
  | "Ideas Shown"
  | "Ideas Failed"
  | "Idea Picked"
  | "Story Created"
  | "Story Failed"
  | "Revision Requested"
  | "Revision Created"
  | "Revision Failed"
  | "Story Copied"
  | "Export Sheet Opened"
  | "Story Exported"
  | "Export Failed"
  | "New Story Started"
  | "Chat Restored"
  | "Feedback Sent";

type Props = Record<string, string | number | boolean | null>;

let client: OverridedMixpanel | null = null;
let queue: [AnalyticsEvent, Props | undefined][] | null = null;

export function analyticsToken(): string {
  return process.env.NEXT_PUBLIC_MIXPANEL_TOKEN ?? "";
}

/** Loads and starts Mixpanel. Called once from instrumentation-client.ts. */
export function initAnalytics(): void {
  const token = analyticsToken();
  if (!token || queue) return;
  queue = [];
  import("mixpanel-browser")
    .then(({ default: mixpanel }) => {
      mixpanel.init(token, {
        // Same-origin proxy (next.config.ts rewrites): ad blockers block api-js.mixpanel.com.
        api_host: `${window.location.origin}/_mp/api`,
        // No trailing slash: Next.js would 308-redirect "/track/" to "/track".
        api_routes: { track: "track", engage: "engage", groups: "groups", record: "record", flags: "flags" },
        track_pageview: "url-with-path",
        autocapture: false,
        persistence: "localStorage",
      });
      client = mixpanel;
      for (const [event, props] of queue ?? []) mixpanel.track(event, props);
      queue = [];
    })
    .catch((error) => {
      logError("Mixpanel failed to load; analytics are off", { error });
      queue = null;
    });
}

export function track(event: AnalyticsEvent, props?: Props): void {
  try {
    if (client) client.track(event, props);
    else queue?.push([event, props]);
  } catch (error) {
    logError("Mixpanel track failed", { error, event });
  }
}
