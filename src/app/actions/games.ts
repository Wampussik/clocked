"use server";

import { requireUser } from "@/lib/auth";
import { searchGames } from "@/lib/games/client";

export interface GameSearchResult {
  rawgId: number;
  name: string;
  slug: string;
  released: string | null;
  coverUrl: string | null;
  platforms: string[];
}

/** Search RAWG for games (auth-gated). Returns a slim shape for the UI. */
export async function searchGamesAction(
  term: string,
): Promise<GameSearchResult[]> {
  await requireUser();
  const trimmed = term.trim();
  if (trimmed.length < 2) return [];

  const results = await searchGames(trimmed, 12);
  return results.map((g) => ({
    rawgId: g.id,
    name: g.name,
    slug: g.slug,
    released: g.released,
    coverUrl: g.background_image,
    platforms: g.platforms?.map((p) => p.platform.name) ?? [],
  }));
}
