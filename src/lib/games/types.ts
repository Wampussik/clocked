import type { NewGame } from "@/lib/db/schema";

/** Raw RAWG API shapes (only the fields we request). */
export interface RawgPlatformRef {
  platform: { id: number; name: string; slug: string };
}

export interface RawgGame {
  id: number;
  slug: string;
  name: string;
  released: string | null; // "YYYY-MM-DD"
  background_image: string | null;
  platforms: RawgPlatformRef[] | null;
  description_raw?: string;
}

export interface RawgSearchResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: RawgGame[];
}

/** Map a raw RAWG game into our local `games` cache row (minus id/synced_at). */
export function toGameCache(g: RawgGame): Omit<NewGame, "id" | "syncedAt"> {
  return {
    rawgId: g.id,
    name: g.name,
    slug: g.slug ?? null,
    coverUrl: g.background_image ?? null,
    firstReleaseDate: g.released ? new Date(g.released) : null,
    platforms:
      g.platforms?.map((p) => ({
        id: p.platform.id,
        name: p.platform.name,
      })) ?? null,
  };
}
