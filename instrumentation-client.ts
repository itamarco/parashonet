import { initBotId } from "botid/client/core";

// Vercel BotID: attaches a challenge token to these requests. The server checks it
// with enforceNotBot() (lib/api.ts). Every route that calls enforceNotBot() must be here.
// Off Vercel (local `next start`, e2e) the challenge script does not exist and would
// stall these fetches, so BotID starts only on Vercel builds.
if (process.env.NEXT_PUBLIC_ON_VERCEL) {
  initBotId({
    protect: [
      { path: "/api/ideas", method: "POST" },
      { path: "/api/story", method: "POST" },
      { path: "/api/revise", method: "POST" },
    ],
  });
}
