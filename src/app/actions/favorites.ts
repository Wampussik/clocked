"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { z } from "zod";

import { requireUser } from "@/lib/auth";
import { withRls } from "@/lib/db";
import { favorites, profiles } from "@/lib/db/schema";

const MAX_FAVORITES = 5;

export type ToggleFavoriteResult =
  | { ok: true; favorited: boolean }
  | { ok: false; error: string };

/** Pin/unpin a game as a profile favorite (up to 5 slots). */
export async function toggleFavorite(
  gameId: string,
): Promise<ToggleFavoriteResult> {
  const user = await requireUser();
  z.string().uuid().parse(gameId);

  const result = await withRls(user.id, async (tx): Promise<ToggleFavoriteResult> => {
    const existing = await tx
      .select({ position: favorites.position })
      .from(favorites)
      .where(and(eq(favorites.userId, user.id), eq(favorites.gameId, gameId)));

    if (existing.length > 0) {
      await tx
        .delete(favorites)
        .where(and(eq(favorites.userId, user.id), eq(favorites.gameId, gameId)));
      return { ok: true, favorited: false };
    }

    const used = await tx
      .select({ position: favorites.position })
      .from(favorites)
      .where(eq(favorites.userId, user.id));
    const taken = new Set(used.map((r) => r.position));

    let slot = 0;
    for (let i = 1; i <= MAX_FAVORITES; i++) {
      if (!taken.has(i)) {
        slot = i;
        break;
      }
    }
    if (slot === 0) {
      return { ok: false, error: `Максимум ${MAX_FAVORITES} избранных` };
    }

    await tx
      .insert(favorites)
      .values({ userId: user.id, gameId, position: slot });
    return { ok: true, favorited: true };
  });

  if (result.ok) {
    revalidatePath("/library");
    // Revalidate the owner's public profile too.
    const [p] = await withRls(user.id, (tx) =>
      tx
        .select({ username: profiles.username })
        .from(profiles)
        .where(eq(profiles.id, user.id))
        .limit(1),
    );
    if (p) revalidatePath(`/${p.username}`);
  }

  return result;
}
