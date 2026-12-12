import { initBotId } from "botid/client/core";
import { initAnalytics } from "./lib/analytics";
import { logError } from "./lib/logger";

window.addEventListener("error", (event) => {
  logError("Unhandled browser error", {
    error: event.error ?? event.message,
    path: window.location.pathname,
    source: event.filename?.split("?")[0], line: event.lineno, column: event.colno,
  });
});
window.addEventListener("unhandledrejection", (event) => {
  logError("Unhandled browser promise rejection", { error: event.reason, path: window.location.pathname });
});

// Vercel BotID: attaches a challenge token to these requests. The server checks it
// with enforceNotBot() (lib/api.ts). Every route that calls enforceNotBot() must be here.
// Off Vercel (local `next start`, e2e) the challenge script does not exist and would
// stall these fetches, so BotID starts only on Vercel builds.
if (process.env.NEXT_PUBLIC_ON_VERCEL) {
  initBotId({
    protect: [
      { path: "/api/feedback", method: "POST" },
      { path: "/api/ideas", method: "POST" },
      { path: "/api/story", method: "POST" },
      { path: "/api/revise", method: "POST" },
    ],
  });
}

// Mixpanel product analytics; off when NEXT_PUBLIC_MIXPANEL_TOKEN is empty.
initAnalytics();
