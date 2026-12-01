import { relations, sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgPolicy,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import {
  anonRole,
  authUid,
  authUsers,
  authenticatedRole,
} from "drizzle-orm/supabase";

/**
 * Questlog data model.
 *
 * RLS is expressed inline via `pgPolicy(...)`; attaching any policy to a table
 * makes drizzle-kit enable RLS on it. The high-level rules:
 *   - profiles / games / favorites / public game_logs -> world-readable (showcase)
 *   - every write is scoped to the owner (auth.uid() = user_id)
 *   - release_tracking is fully private to its owner
 *
 * The `postgres`/service_role connection bypasses RLS and is used only for
 * trusted server work (IGDB cache upserts, cron). User-facing access goes
 * through the RLS-scoped client in `./index.ts` (`withRls`).
 */

export const gameStatus = pgEnum("game_status", [
  "planned",
  "playing",
  "completed",
  "dropped",
]);

/** Public profile / showcase. `id` mirrors auth.users.id. */
export const profiles = pgTable(
  "profiles",
  {
    id: uuid("id")
      .primaryKey()
      .references(() => authUsers.id, { onDelete: "cascade" }),
    username: text("username").notNull(),
    displayName: text("display_name"),
    avatarUrl: text("avatar_url"),
    bio: text("bio"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("profiles_username_key").on(t.username),
    pgPolicy("profiles_select_public", {
      for: "select",
      to: [anonRole, authenticatedRole],
      using: sql`true`,
    }),
    pgPolicy("profiles_insert_own", {
      for: "insert",
      to: authenticatedRole,
      withCheck: sql`${authUid} = ${t.id}`,
    }),
    pgPolicy("profiles_update_own", {
      for: "update",
      to: authenticatedRole,
      using: sql`${authUid} = ${t.id}`,
      withCheck: sql`${authUid} = ${t.id}`,
    }),
    pgPolicy("profiles_delete_own", {
      for: "delete",
      to: authenticatedRole,
      using: sql`${authUid} = ${t.id}`,
    }),
  ],
);

/** Local cache of RAWG games. RAWG stays the source of truth; sync on demand. */
export const games = pgTable(
  "games",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    rawgId: integer("rawg_id").notNull(),
    name: text("name").notNull(),
    slug: text("slug"),
    coverUrl: text("cover_url"),
    firstReleaseDate: timestamp("first_release_date", { withTimezone: true }),
    platforms: jsonb("platforms").$type<GamePlatform[]>(),
    syncedAt: timestamp("synced_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("games_rawg_id_key").on(t.rawgId),
    index("games_name_idx").on(t.name),
    // Shared cache: world-readable; any signed-in user may cache/refresh a game.
    pgPolicy("games_select_public", {
      for: "select",
      to: [anonRole, authenticatedRole],
      using: sql`true`,
    }),
    pgPolicy("games_insert_auth", {
      for: "insert",
      to: authenticatedRole,
      withCheck: sql`true`,
    }),
    pgPolicy("games_update_auth", {
      for: "update",
      to: authenticatedRole,
      using: sql`true`,
      withCheck: sql`true`,
    }),
  ],
);

/**
 * The central entity: a *log* of playing a game. A single game can be logged
 * many times (replays), each with its own status, rating, platform and review.
 */
export const gameLogs = pgTable(
  "game_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    gameId: uuid("game_id")
      .notNull()
      .references(() => games.id, { onDelete: "cascade" }),
    status: gameStatus("status").notNull().default("planned"),
    // 1..10; rendered as 5 stars with halves (1:1 mapping). Null = unrated.
    rating: smallint("rating"),
    review: text("review"),
    platform: text("platform"),
    isPublic: boolean("is_public").notNull().default(true),
    startedAt: timestamp("started_at", { withTimezone: true }),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("game_logs_user_id_idx").on(t.userId),
    index("game_logs_game_id_idx").on(t.gameId),
    index("game_logs_user_status_idx").on(t.userId, t.status),
    check(
      "game_logs_rating_range",
      sql`${t.rating} is null or (${t.rating} between 1 and 10)`,
    ),
    // Public logs are visible to everyone; owners always see their own.
    pgPolicy("game_logs_select", {
      for: "select",
      to: [anonRole, authenticatedRole],
      using: sql`${t.isPublic} = true or ${authUid} = ${t.userId}`,
    }),
    pgPolicy("game_logs_insert_own", {
      for: "insert",
      to: authenticatedRole,
      withCheck: sql`${authUid} = ${t.userId}`,
    }),
    pgPolicy("game_logs_update_own", {
      for: "update",
      to: authenticatedRole,
      using: sql`${authUid} = ${t.userId}`,
      withCheck: sql`${authUid} = ${t.userId}`,
    }),
    pgPolicy("game_logs_delete_own", {
      for: "delete",
      to: authenticatedRole,
      using: sql`${authUid} = ${t.userId}`,
    }),
  ],
);

/** Up to 5 favorite games pinned on the public profile. */
export const favorites = pgTable(
  "favorites",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    gameId: uuid("game_id")
      .notNull()
      .references(() => games.id, { onDelete: "cascade" }),
    position: smallint("position").notNull(),
  },
  (t) => [
    // One game per slot, up to 5 slots per user.
    primaryKey({ columns: [t.userId, t.position] }),
    uniqueIndex("favorites_user_game_key").on(t.userId, t.gameId),
    check("favorites_position_range", sql`${t.position} between 1 and 5`),
    pgPolicy("favorites_select_public", {
      for: "select",
      to: [anonRole, authenticatedRole],
      using: sql`true`,
    }),
    pgPolicy("favorites_insert_own", {
      for: "insert",
      to: authenticatedRole,
      withCheck: sql`${authUid} = ${t.userId}`,
    }),
    pgPolicy("favorites_update_own", {
      for: "update",
      to: authenticatedRole,
      using: sql`${authUid} = ${t.userId}`,
      withCheck: sql`${authUid} = ${t.userId}`,
    }),
    pgPolicy("favorites_delete_own", {
      for: "delete",
      to: authenticatedRole,
      using: sql`${authUid} = ${t.userId}`,
    }),
  ],
);

/** Private per-user "notify me when this releases" tracking. */
export const releaseTracking = pgTable(
  "release_tracking",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    gameId: uuid("game_id")
      .notNull()
      .references(() => games.id, { onDelete: "cascade" }),
    notify: boolean("notify").notNull().default(true),
    lastNotifiedAt: timestamp("last_notified_at", { withTimezone: true }),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.gameId] }),
    // Fully private: no anon policy, owner-only for every operation.
    pgPolicy("release_tracking_all_own", {
      for: "all",
      to: authenticatedRole,
      using: sql`${authUid} = ${t.userId}`,
      withCheck: sql`${authUid} = ${t.userId}`,
    }),
  ],
);

// --- Relations (Drizzle query API) ---

export const profilesRelations = relations(profiles, ({ many }) => ({
  logs: many(gameLogs),
  favorites: many(favorites),
  tracking: many(releaseTracking),
}));

export const gamesRelations = relations(games, ({ many }) => ({
  logs: many(gameLogs),
  favorites: many(favorites),
  tracking: many(releaseTracking),
}));

export const gameLogsRelations = relations(gameLogs, ({ one }) => ({
  profile: one(profiles, {
    fields: [gameLogs.userId],
    references: [profiles.id],
  }),
  game: one(games, { fields: [gameLogs.gameId], references: [games.id] }),
}));

export const favoritesRelations = relations(favorites, ({ one }) => ({
  profile: one(profiles, {
    fields: [favorites.userId],
    references: [profiles.id],
  }),
  game: one(games, { fields: [favorites.gameId], references: [games.id] }),
}));

export const releaseTrackingRelations = relations(releaseTracking, ({ one }) => ({
  profile: one(profiles, {
    fields: [releaseTracking.userId],
    references: [profiles.id],
  }),
  game: one(games, {
    fields: [releaseTracking.gameId],
    references: [games.id],
  }),
}));

// --- Types ---

export type GamePlatform = {
  id: number;
  name: string;
  abbreviation?: string;
};

export type GameStatus = (typeof gameStatus.enumValues)[number];

export type Profile = typeof profiles.$inferSelect;
export type NewProfile = typeof profiles.$inferInsert;
export type Game = typeof games.$inferSelect;
export type NewGame = typeof games.$inferInsert;
export type GameLog = typeof gameLogs.$inferSelect;
export type NewGameLog = typeof gameLogs.$inferInsert;
export type Favorite = typeof favorites.$inferSelect;
export type NewFavorite = typeof favorites.$inferInsert;
export type ReleaseTracking = typeof releaseTracking.$inferSelect;
export type NewReleaseTracking = typeof releaseTracking.$inferInsert;
