import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { createTestDb } from "@/tests/db";

let client: PGlite;

beforeAll(async () => {
  ({ client } = await createTestDb());
});
afterAll(() => client.close());

describe("migrations", () => {
  it("create the app tables", async () => {
    const { rows } = await client.query<{ table_name: string }>(
      "select table_name from information_schema.tables where table_schema = 'public' order by table_name",
    );
    expect(rows.map((r) => r.table_name)).toEqual(["admin_sessions", "idea_sets","prompt_settings", "rate_limits", "stories", "story_versions"]);
  });
});
