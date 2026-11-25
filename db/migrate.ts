// Applies db/migrations to the database in DATABASE_URL (Neon) over HTTP.
// Run with `npm run db:migrate`. Loads .env then .env.local (later wins; real env vars win over both).
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { migrate } from "drizzle-orm/neon-http/migrator";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set. Add it to .env.local or the environment.");
  process.exit(1);
}

await migrate(drizzle(neon(url)), {
  migrationsFolder: new URL("./migrations", import.meta.url).pathname,
});
console.log("Migrations applied.");
