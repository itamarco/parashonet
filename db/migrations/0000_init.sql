CREATE TABLE "idea_sets" (
	"key" text PRIMARY KEY NOT NULL,
	"topic" text NOT NULL,
	"age" text NOT NULL,
	"ideas" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rate_limits" (
	"ip" text NOT NULL,
	"window_start" timestamp with time zone NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "rate_limits_ip_window_start_pk" PRIMARY KEY("ip","window_start")
);
--> statement-breakpoint
CREATE TABLE "stories" (
	"key" text PRIMARY KEY NOT NULL,
	"story" jsonb NOT NULL,
	"model" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "story_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"session_id" text NOT NULL,
	"parent_id" uuid,
	"version" integer NOT NULL,
	"story" jsonb NOT NULL,
	"change_request" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "story_versions" ADD CONSTRAINT "story_versions_parent_id_story_versions_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."story_versions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "story_versions_session_idx" ON "story_versions" USING btree ("session_id");