import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // VERCEL=1 at build time on Vercel only. The client reads this to start BotID,
  // whose challenge script exists only on Vercel (elsewhere it blocks API fetches).
  env: { NEXT_PUBLIC_ON_VERCEL: process.env.VERCEL ? "1" : "" },
  // Mixpanel through our own domain, so ad blockers do not drop events (lib/analytics.ts).
  // The project uses EU data residency, so events go to the EU endpoint.
  async rewrites() {
    return [{ source: "/_mp/api/:path*", destination: "https://api-eu.mixpanel.com/:path*" }];
  },
};

export default nextConfig;
