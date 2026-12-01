CREATE TYPE "public"."game_status" AS ENUM('planned', 'playing', 'completed', 'dropped');--> statement-breakpoint
CREATE TABLE "favorites" (
	"user_id" uuid NOT NULL,
	"game_id" uuid NOT NULL,
	"position" smallint NOT NULL,
	CONSTRAINT "favorites_user_id_position_pk" PRIMARY KEY("user_id","position"),
	CONSTRAINT "favorites_position_range" CHECK ("favorites"."position" between 1 and 5)
);
--> statement-breakpoint
ALTER TABLE "favorites" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "game_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"game_id" uuid NOT NULL,
	"status" "game_status" DEFAULT 'planned' NOT NULL,
	"rating" smallint,
	"review" text,
	"platform" text,
	"is_public" boolean DEFAULT true NOT NULL,
	"started_at" timestamp with time zone,
	"finished_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "game_logs_rating_range" CHECK ("game_logs"."rating" is null or ("game_logs"."rating" between 1 and 10))
);
--> statement-breakpoint
ALTER TABLE "game_logs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "games" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"rawg_id" integer NOT NULL,
	"name" text NOT NULL,
	"slug" text,
	"cover_url" text,
	"first_release_date" timestamp with time zone,
	"platforms" jsonb,
	"synced_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "games" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "profiles" (
	"id" uuid PRIMARY KEY NOT NULL,
	"username" text NOT NULL,
	"display_name" text,
	"avatar_url" text,
	"bio" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "profiles" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "release_tracking" (
	"user_id" uuid NOT NULL,
	"game_id" uuid NOT NULL,
	"notify" boolean DEFAULT true NOT NULL,
	"last_notified_at" timestamp with time zone,
	CONSTRAINT "release_tracking_user_id_game_id_pk" PRIMARY KEY("user_id","game_id")
);
--> statement-breakpoint
ALTER TABLE "release_tracking" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "favorites" ADD CONSTRAINT "favorites_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "favorites" ADD CONSTRAINT "favorites_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "game_logs" ADD CONSTRAINT "game_logs_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "game_logs" ADD CONSTRAINT "game_logs_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_id_users_id_fk" FOREIGN KEY ("id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "release_tracking" ADD CONSTRAINT "release_tracking_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "release_tracking" ADD CONSTRAINT "release_tracking_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "favorites_user_game_key" ON "favorites" USING btree ("user_id","game_id");--> statement-breakpoint
CREATE INDEX "game_logs_user_id_idx" ON "game_logs" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "game_logs_game_id_idx" ON "game_logs" USING btree ("game_id");--> statement-breakpoint
CREATE INDEX "game_logs_user_status_idx" ON "game_logs" USING btree ("user_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "games_rawg_id_key" ON "games" USING btree ("rawg_id");--> statement-breakpoint
CREATE INDEX "games_name_idx" ON "games" USING btree ("name");--> statement-breakpoint
CREATE UNIQUE INDEX "profiles_username_key" ON "profiles" USING btree ("username");--> statement-breakpoint
CREATE POLICY "favorites_select_public" ON "favorites" AS PERMISSIVE FOR SELECT TO "anon", "authenticated" USING (true);--> statement-breakpoint
CREATE POLICY "favorites_insert_own" ON "favorites" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ((select auth.uid()) = "favorites"."user_id");--> statement-breakpoint
CREATE POLICY "favorites_update_own" ON "favorites" AS PERMISSIVE FOR UPDATE TO "authenticated" USING ((select auth.uid()) = "favorites"."user_id") WITH CHECK ((select auth.uid()) = "favorites"."user_id");--> statement-breakpoint
CREATE POLICY "favorites_delete_own" ON "favorites" AS PERMISSIVE FOR DELETE TO "authenticated" USING ((select auth.uid()) = "favorites"."user_id");--> statement-breakpoint
CREATE POLICY "game_logs_select" ON "game_logs" AS PERMISSIVE FOR SELECT TO "anon", "authenticated" USING ("game_logs"."is_public" = true or (select auth.uid()) = "game_logs"."user_id");--> statement-breakpoint
CREATE POLICY "game_logs_insert_own" ON "game_logs" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ((select auth.uid()) = "game_logs"."user_id");--> statement-breakpoint
CREATE POLICY "game_logs_update_own" ON "game_logs" AS PERMISSIVE FOR UPDATE TO "authenticated" USING ((select auth.uid()) = "game_logs"."user_id") WITH CHECK ((select auth.uid()) = "game_logs"."user_id");--> statement-breakpoint
CREATE POLICY "game_logs_delete_own" ON "game_logs" AS PERMISSIVE FOR DELETE TO "authenticated" USING ((select auth.uid()) = "game_logs"."user_id");--> statement-breakpoint
CREATE POLICY "games_select_public" ON "games" AS PERMISSIVE FOR SELECT TO "anon", "authenticated" USING (true);--> statement-breakpoint
CREATE POLICY "games_insert_auth" ON "games" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (true);--> statement-breakpoint
CREATE POLICY "games_update_auth" ON "games" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);--> statement-breakpoint
CREATE POLICY "profiles_select_public" ON "profiles" AS PERMISSIVE FOR SELECT TO "anon", "authenticated" USING (true);--> statement-breakpoint
CREATE POLICY "profiles_insert_own" ON "profiles" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ((select auth.uid()) = "profiles"."id");--> statement-breakpoint
CREATE POLICY "profiles_update_own" ON "profiles" AS PERMISSIVE FOR UPDATE TO "authenticated" USING ((select auth.uid()) = "profiles"."id") WITH CHECK ((select auth.uid()) = "profiles"."id");--> statement-breakpoint
CREATE POLICY "profiles_delete_own" ON "profiles" AS PERMISSIVE FOR DELETE TO "authenticated" USING ((select auth.uid()) = "profiles"."id");--> statement-breakpoint
CREATE POLICY "release_tracking_all_own" ON "release_tracking" AS PERMISSIVE FOR ALL TO "authenticated" USING ((select auth.uid()) = "release_tracking"."user_id") WITH CHECK ((select auth.uid()) = "release_tracking"."user_id");