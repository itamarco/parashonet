import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // VERCEL=1 at build time on Vercel only. The client reads this to start BotID,
  // whose challenge script exists only on Vercel (elsewhere it blocks API fetches).
  env: { NEXT_PUBLIC_ON_VERCEL: process.env.VERCEL ? "1" : "" },
  // PGlite (in-memory Postgres) is only for e2e runs with DATABASE_URL=pglite:memory.
  // Keep it out of the server bundle and out of deployed functions.
  serverExternalPackages: ["@electric-sql/pglite"],
  outputFileTracingExcludes: {
    "*": ["node_modules/@electric-sql/pglite/**"],
  },
};

export default nextConfig;
