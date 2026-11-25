import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // PGlite (in-memory Postgres) is only for e2e runs with DATABASE_URL=pglite:memory.
  // Keep it out of the server bundle and out of deployed functions.
  serverExternalPackages: ["@electric-sql/pglite"],
  outputFileTracingExcludes: {
    "*": ["node_modules/@electric-sql/pglite/**"],
  },
};

export default nextConfig;
