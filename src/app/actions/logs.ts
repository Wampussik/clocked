"use server";

import { revalidatePath } from "next/cache";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";

import { requireUser } from "@/lib/auth";
import { withRls } from "@/lib/db";
import { gameLogs, games } from "@/lib/db/schema";
import { getGameByRawgId } from "@/lib/games/client";
import { toGameCache } from "@/lib/games/types";
import { STATUS_VALUES } from "@/lib/status";

const statusEnum = z.enum(STATUS_VALUES);

const addLogSchema = z.object({
  rawgId: z.number().int().positive(),
  status: statusEnum,
});

/** Cache the RAWG game locally (if needed) and create a new log for the user. */
export async function addLog(input: z.infer<typeof addLogSchema>) {
  const user = await requireUser();
  const { rawgId, status } = addLogSchema.parse(input);

  // RAWG is the source of truth — fetch authoritative data server-side.
  const rawg = await getGameByRawgId(rawgId);
  if (!rawg) throw new Error("Игра не найдена в RAWG");
  const cache = toGameCache(rawg);

  await withRls(user.id, async (tx) => {
    const [game] = await tx
      .insert(games)
      .values(cache)
      .onConflictDoUpdate({
        target: games.rawgId,
        set: { ...cache, syncedAt: sql`now()` },
      })
      .returning({ id: games.id });

    await tx.insert(gameLogs).values({
      userId: user.id,
      gameId: game.id,
      status,
    });
  });

  revalidatePath("/library");
}

const updateLogSchema = z.object({
  id: z.string().uuid(),
  status: statusEnum,
  rating: z.number().int().min(1).max(10).nullable(),
  review: z.string().max(5000).nullable(),
  platform: z.string().max(100).nullable(),
  isPublic: z.boolean(),
  startedAt: z.string().nullable(),
  finishedAt: z.string().nullable(),
});

export async function updateLog(input: z.infer<typeof updateLogSchema>) {
  const user = await requireUser();
  const data = updateLogSchema.parse(input);

  await withRls(user.id, (tx) =>
    tx
      .update(gameLogs)
      .set({
        status: data.status,
        rating: data.rating,
        review: data.review?.trim() || null,
        platform: data.platform?.trim() || null,
        isPublic: data.isPublic,
        startedAt: data.startedAt ? new Date(data.startedAt) : null,
        finishedAt: data.finishedAt ? new Date(data.finishedAt) : null,
        updatedAt: sql`now()`,
      })
      // RLS also enforces ownership; the explicit filter keeps intent clear.
      .where(and(eq(gameLogs.id, data.id), eq(gameLogs.userId, user.id))),
  );

  revalidatePath("/library");
}

export async function deleteLog(id: string) {
  const user = await requireUser();
  z.string().uuid().parse(id);

  await withRls(user.id, (tx) =>
    tx
      .delete(gameLogs)
      .where(and(eq(gameLogs.id, id), eq(gameLogs.userId, user.id))),
  );

  revalidatePath("/library");
}
