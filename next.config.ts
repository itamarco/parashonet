import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // VERCEL=1 at build time on Vercel only. The client reads this to start BotID,
  // whose challenge script exists only on Vercel (elsewhere it blocks API fetches).
  env: { NEXT_PUBLIC_ON_VERCEL: process.env.VERCEL ? "1" : "" },
};

export default nextConfig;
