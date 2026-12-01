import { z } from "zod";

import type { RawgGame, RawgSearchResponse } from "./types";

/**
 * RAWG API client (https://rawg.io/apidocs) — our game data source.
 *
 * Auth is a simple API key passed as the `key` query parameter (no OAuth, no
 * token exchange). The free tier is capped per month rather than per second, so
 * no client-side rate limiter is needed — we cache results in our own DB.
 *
 * Reads RAWG_API_KEY directly so it can be exercised standalone (see
 * `scripts/test-rawg.ts`) without the full app env.
 */

const RAWG_BASE_URL = "https://api.rawg.io/api";

const keySchema = z.string().min(1, "RAWG_API_KEY is not set");

function getApiKey(): string {
  return keySchema.parse(process.env.RAWG_API_KEY);
}

async function rawgRequest<T>(
  path: string,
  params: Record<string, string | number> = {},
): Promise<T> {
  const url = new URL(`${RAWG_BASE_URL}${path}`);
  url.searchParams.set("key", getApiKey());
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, String(v));
  }

  const res = await fetch(url, {
    headers: { Accept: "application/json" },
    // We cache results in our own DB; never cache at the fetch layer.
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(
      `RAWG "${path}" failed: ${res.status} ${res.statusText} — ${await res.text()}`,
    );
  }

  return (await res.json()) as T;
}

/** Full-text search for games. */
export async function searchGames(
  term: string,
  limit = 20,
): Promise<RawgGame[]> {
  const data = await rawgRequest<RawgSearchResponse>("/games", {
    search: term,
    search_precise: "true",
    page_size: limit,
  });
  return data.results;
}

/** Fetch a single game by its RAWG id (or slug). Returns null if not found. */
export async function getGameByRawgId(
  idOrSlug: number | string,
): Promise<RawgGame | null> {
  try {
    return await rawgRequest<RawgGame>(`/games/${idOrSlug}`);
  } catch (err) {
    if (err instanceof Error && err.message.includes(" 404 ")) return null;
    throw err;
  }
}
