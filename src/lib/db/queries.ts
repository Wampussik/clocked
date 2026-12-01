import { and, asc, desc, eq, sql } from "drizzle-orm";

import { withRls } from "./index";
import {
  favorites,
  gameLogs,
  profiles,
  type Game,
  type GameLog,
  type GameStatus,
  type Profile,
} from "./schema";

export type LogWithGame = GameLog & { game: Game };
export type FavoriteWithGame = { userId: string; gameId: string; position: number; game: Game };

// --- Current user (owner) ---

/** All of the current user's logs, optionally filtered by status. */
export async function getMyLogs(
  userId: string,
  status?: GameStatus,
): Promise<LogWithGame[]> {
  return withRls(userId, (tx) =>
    tx.query.gameLogs.findMany({
      where: status
        ? and(eq(gameLogs.userId, userId), eq(gameLogs.status, status))
        : eq(gameLogs.userId, userId),
      with: { game: true },
      orderBy: [desc(gameLogs.updatedAt)],
    }),
  ) as Promise<LogWithGame[]>;
}

/** Count of the current user's logs per status. */
export async function getMyStatusCounts(
  userId: string,
): Promise<Record<GameStatus, number> & { all: number }> {
  const rows = await withRls(userId, (tx) =>
    tx
      .select({ status: gameLogs.status })
      .from(gameLogs)
      .where(eq(gameLogs.userId, userId)),
  );
  const counts = { planned: 0, playing: 0, completed: 0, dropped: 0, all: 0 };
  for (const r of rows) {
    counts[r.status] += 1;
    counts.all += 1;
  }
  return counts;
}

/** The current user's profile row. */
export async function getMyProfile(userId: string): Promise<Profile | null> {
  const [p] = await withRls(userId, (tx) =>
    tx.select().from(profiles).where(eq(profiles.id, userId)).limit(1),
  );
  return p ?? null;
}

/** Game ids the current user has pinned as favorites. */
export async function getMyFavoriteGameIds(userId: string): Promise<string[]> {
  const rows = await withRls(userId, (tx) =>
    tx
      .select({ gameId: favorites.gameId })
      .from(favorites)
      .where(eq(favorites.userId, userId)),
  );
  return rows.map((r) => r.gameId);
}

// --- Public showcase (read as anonymous so RLS enforces the public view) ---

/** Public profile by username, or null if not found. */
export async function getPublicProfile(
  username: string,
): Promise<Profile | null> {
  const [p] = await withRls(null, (tx) =>
    tx.select().from(profiles).where(eq(profiles.username, username)).limit(1),
  );
  return p ?? null;
}

/** Public logs for a user (RLS hides private ones), newest playthrough first. */
export async function getPublicLogs(userId: string): Promise<LogWithGame[]> {
  return withRls(null, (tx) =>
    tx.query.gameLogs.findMany({
      where: eq(gameLogs.userId, userId),
      with: { game: true },
      orderBy: [
        sql`${gameLogs.finishedAt} desc nulls last`,
        desc(gameLogs.updatedAt),
      ],
    }),
  ) as Promise<LogWithGame[]>;
}

/** A user's pinned favorites (public), ordered by slot. */
export async function getPublicFavorites(
  userId: string,
): Promise<FavoriteWithGame[]> {
  return withRls(null, (tx) =>
    tx.query.favorites.findMany({
      where: eq(favorites.userId, userId),
      with: { game: true },
      orderBy: [asc(favorites.position)],
    }),
  ) as Promise<FavoriteWithGame[]>;
}
