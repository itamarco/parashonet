import { sql } from "drizzle-orm";
import {
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";

/** Three idea cards per topic + age. Key: see `ideaSetKey` in lib/cache.ts. */
export const ideaSets = pgTable("idea_sets", {
  key: text("key").primaryKey(),
  topic: text("topic").notNull(),
  age: text("age").notNull(),
  ideas: jsonb("ideas").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Generated story + activities per topic + idea + age. Key: see `storyKey` in lib/cache.ts. */
export const stories = pgTable("stories", {
  key: text("key").primaryKey(),
  story: jsonb("story").notNull(),
  model: text("model").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Per-session story versions: version 1 is the original, each change request adds n+1. */
export const storyVersions = pgTable(
  "story_versions",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    sessionId: text("session_id").notNull(),
    parentId: uuid("parent_id").references((): AnyPgColumn => storyVersions.id, {
      onDelete: "set null",
    }),
    version: integer("version").notNull(),
    story: jsonb("story").notNull(),
    changeRequest: text("change_request"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("story_versions_session_idx").on(t.sessionId)],
);

/** Fixed-window request counters for the LLM routes, one row per IP per window. */
export const rateLimits = pgTable(
  "rate_limits",
  {
    ip: text("ip").notNull(),
    windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
    count: integer("count").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.ip, t.windowStart] })],
);

/**
 * Prompt templates, one row per key (system, ideas, story, revise, ageChange), edited in /admin.
 * The only source of prompts: migration 0002 seeds them, and a missing row is an error.
 */
export const promptSettings = pgTable("prompt_settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * One row per admin login. The cookie holds a random token; only its SHA-256 is stored.
 * `passwordTag` ties the session to the current ADMIN_PASSWORD, so changing it logs everyone out.
 */
export const adminSessions = pgTable("admin_sessions", {
  tokenHash: text("token_hash").primaryKey(),
  passwordTag: text("password_tag").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
