import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import { getServerEnv } from "@/lib/env";
import * as schema from "./schema";

/**
 * Trusted admin connection. Connects as the database owner, so **RLS is
 * bypassed**. Use ONLY from trusted server code that has already authorised the
 * caller: IGDB cache upserts, cron jobs, background sync. For anything driven by
 * an end user, use `withRls` below so policies are enforced.
 *
 * `prepare: false` is required for Supabase's transaction-mode pooler (pgbouncer).
 */
const client = postgres(getServerEnv().DATABASE_URL, {
  prepare: false,
  // Keep the per-instance pool small — Supabase's pooler is shared across all
  // server instances, so a large pool per instance exhausts it quickly.
  max: 5,
  idle_timeout: 20,
});

export const db = drizzle({ client, schema });

export type Database = typeof db;

/** Transaction handle passed to `withRls` callbacks. */
export type TxClient = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Run `fn` inside a transaction scoped to a specific user (or anonymous), so
 * that RLS policies using `auth.uid()` are enforced — mirroring how Supabase /
 * PostgREST executes queries.
 *
 * Pass the authenticated user's id (from the Supabase session) to act as that
 * user, or `null` for anonymous / public read access.
 */
export async function withRls<T>(
  userId: string | null,
  fn: (tx: TxClient) => Promise<T>,
): Promise<T> {
  return db.transaction(async (tx) => {
    if (userId) {
      const claims = JSON.stringify({ sub: userId, role: "authenticated" });
      await tx.execute(
        sql`select set_config('request.jwt.claims', ${claims}, true)`,
      );
      await tx.execute(sql`set local role authenticated`);
    } else {
      await tx.execute(sql`set local role anon`);
    }
    return fn(tx);
  });
}

export * as schema from "./schema";
