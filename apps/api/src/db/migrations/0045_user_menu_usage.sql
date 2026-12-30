CREATE TABLE IF NOT EXISTS "user_menu_usage" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "menu_key" varchar(64) NOT NULL,
  "hit_count" integer DEFAULT 0 NOT NULL,
  "last_used_at" timestamp with time zone DEFAULT now() NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "uq_user_menu_usage_user_menu"
  ON "user_menu_usage" ("user_id", "menu_key");

CREATE INDEX IF NOT EXISTS "idx_user_menu_usage_user_hits"
  ON "user_menu_usage" ("user_id", "hit_count" DESC, "last_used_at" DESC);
