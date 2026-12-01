import { config } from "dotenv";

// Load env BEFORE importing app modules (db/index reads env at import time).
config({ path: ".env.local", override: true });

const TEST_UID = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const TEST_EMAIL = "clocked-e2e@example.com";

let failures = 0;
function check(cond: boolean, msg: string) {
  console.log(`${cond ? "✅" : "❌"} ${msg}`);
  if (!cond) failures++;
}

async function main() {
  const { default: postgres } = await import("postgres");
  const { and, eq, sql } = await import("drizzle-orm");
  const { withRls } = await import("../src/lib/db");
  const { games, gameLogs } = await import("../src/lib/db/schema");
  const { getMyLogs, getMyProfile, getMyStatusCounts } = await import(
    "../src/lib/db/queries"
  );
  const { getGameByRawgId, searchGames } = await import(
    "../src/lib/games/client"
  );
  const { toGameCache } = await import("../src/lib/games/types");

  const admin = postgres(process.env.DIRECT_URL!, { prepare: false });

  try {
    // --- clean any leftover, then create a confirmed auth user ---
    await admin`delete from auth.users where id = ${TEST_UID}`;
    await admin`
      insert into auth.users
        (id, instance_id, aud, role, email, encrypted_password,
         email_confirmed_at, created_at, updated_at,
         raw_app_meta_data, raw_user_meta_data,
         confirmation_token, recovery_token, email_change_token_new, email_change)
      values
        (${TEST_UID}, '00000000-0000-0000-0000-000000000000',
         'authenticated', 'authenticated', ${TEST_EMAIL}, '',
         now(), now(), now(),
         '{"provider":"email","providers":["email"]}'::jsonb,
         '{"display_name":"E2E Tester"}'::jsonb,
         '', '', '', '')`;

    // --- trigger should have seeded a profile ---
    const profile = await getMyProfile(TEST_UID);
    check(!!profile, `trigger seeded profile (username=${profile?.username})`);

    // --- RAWG search (raw client returns `id`; the action maps it to rawgId) ---
    const results = await searchGames("hollow knight", 5);
    const pick = results[0];
    check(
      results.length > 0 && typeof pick.id === "number",
      `RAWG search -> ${results.length} results, top="${pick?.name}" (id=${pick?.id})`,
    );

    // --- addLog: fetch authoritative game + upsert cache + insert log ---
    const rawg = await getGameByRawgId(pick.id);
    check(
      !!rawg && rawg.name === pick.name,
      `getGameByRawgId(${pick.id}) -> "${rawg?.name}"`,
    );
    const cache = toGameCache(rawg!);

    const logId = await withRls(TEST_UID, async (tx) => {
      const [g] = await tx
        .insert(games)
        .values(cache)
        .onConflictDoUpdate({
          target: games.rawgId,
          set: { ...cache, syncedAt: sql`now()` },
        })
        .returning({ id: games.id });
      const [l] = await tx
        .insert(gameLogs)
        .values({ userId: TEST_UID, gameId: g.id, status: "playing" })
        .returning({ id: gameLogs.id });
      return l.id;
    });
    check(!!logId, `addLog created log ${logId}`);

    // --- read back via the real page query ---
    let logs = await getMyLogs(TEST_UID);
    check(
      logs.length === 1 && logs[0].game.name === rawg!.name,
      `getMyLogs -> 1 log joined to game "${logs[0]?.game.name}"`,
    );

    // --- updateLog ---
    await withRls(TEST_UID, (tx) =>
      tx
        .update(gameLogs)
        .set({
          status: "completed",
          rating: 9,
          review: "Отличная игра",
          isPublic: true,
          updatedAt: sql`now()`,
        })
        .where(and(eq(gameLogs.id, logId), eq(gameLogs.userId, TEST_UID))),
    );
    logs = await getMyLogs(TEST_UID, "completed");
    check(
      logs.length === 1 && logs[0].rating === 9 && logs[0].status === "completed",
      `updateLog -> rating=9, status=completed`,
    );

    // --- status counts ---
    const counts = await getMyStatusCounts(TEST_UID);
    check(
      counts.all === 1 && counts.completed === 1 && counts.playing === 0,
      `counts all=${counts.all} completed=${counts.completed}`,
    );

    // --- RLS: make private, anon must NOT see it; owner still can ---
    await withRls(TEST_UID, (tx) =>
      tx.update(gameLogs).set({ isPublic: false }).where(eq(gameLogs.id, logId)),
    );
    const anonSees = await withRls(null, (tx) =>
      tx.select().from(gameLogs).where(eq(gameLogs.id, logId)),
    );
    check(anonSees.length === 0, `RLS: anon cannot read private log`);
    const ownerSees = await withRls(TEST_UID, (tx) =>
      tx.select().from(gameLogs).where(eq(gameLogs.id, logId)),
    );
    check(ownerSees.length === 1, `RLS: owner reads own private log`);

    // --- deleteLog ---
    await withRls(TEST_UID, (tx) =>
      tx
        .delete(gameLogs)
        .where(and(eq(gameLogs.id, logId), eq(gameLogs.userId, TEST_UID))),
    );
    logs = await getMyLogs(TEST_UID);
    check(logs.length === 0, `deleteLog -> 0 logs`);

    // --- teardown + cascade check ---
    await admin`delete from auth.users where id = ${TEST_UID}`;
    const leftover = await admin`select 1 from profiles where id = ${TEST_UID}`;
    check(leftover.length === 0, `cascade delete removed profile`);
  } finally {
    await admin.end();
  }

  console.log(
    failures === 0
      ? "\n🎉 Все проверки прошли."
      : `\n💥 Провалов: ${failures}`,
  );
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error("\nE2E crashed:\n", e);
  process.exit(1);
});
