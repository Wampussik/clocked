import { config } from "dotenv";

config({ path: ".env.local", override: true });

const BASE = "http://localhost:3100";
const UID = "cccccccc-cccc-cccc-cccc-cccccccccccc";
const EMAIL = "clocked-s2@example.com";
const USERNAME = "profile_a";

let failures = 0;
function check(cond: boolean, msg: string) {
  console.log(`${cond ? "✅" : "❌"} ${msg}`);
  if (!cond) failures++;
}

async function main() {
  const { default: postgres } = await import("postgres");
  const { eq, sql } = await import("drizzle-orm");
  const { withRls } = await import("../src/lib/db");
  const { games, gameLogs, favorites, profiles } = await import(
    "../src/lib/db/schema"
  );
  const {
    getPublicProfile,
    getPublicLogs,
    getPublicFavorites,
  } = await import("../src/lib/db/queries");
  const { getGameByRawgId, searchGames } = await import(
    "../src/lib/games/client"
  );
  const { toGameCache } = await import("../src/lib/games/types");

  const admin = postgres(process.env.DIRECT_URL!, { prepare: false });

  const cacheGame = async (tx: any, name: string) => {
    const pick = (await searchGames(name, 1))[0];
    const rawg = await getGameByRawgId(pick.id);
    const [g] = await tx
      .insert(games)
      .values(toGameCache(rawg!))
      .onConflictDoUpdate({
        target: games.rawgId,
        set: { ...toGameCache(rawg!), syncedAt: sql`now()` },
      })
      .returning({ id: games.id });
    return { id: g.id as string, name: rawg!.name };
  };

  try {
    await admin`delete from auth.users where id = ${UID}`;
    await admin`
      insert into auth.users
        (id, instance_id, aud, role, email, encrypted_password,
         email_confirmed_at, created_at, updated_at,
         raw_app_meta_data, raw_user_meta_data,
         confirmation_token, recovery_token, email_change_token_new, email_change)
      values
        (${UID}, '00000000-0000-0000-0000-000000000000',
         'authenticated', 'authenticated', ${EMAIL}, '',
         now(), now(), now(),
         '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
         '', '', '', '')`;

    const publicGameName = "Hollow Knight";
    const privateGameName = "Celeste";

    await withRls(UID, async (tx) => {
      await tx
        .update(profiles)
        .set({ username: USERNAME, displayName: "Player A", bio: "RPG enjoyer" })
        .where(eq(profiles.id, UID));

      const pub = await cacheGame(tx, publicGameName);
      const priv = await cacheGame(tx, privateGameName);

      await tx.insert(gameLogs).values({
        userId: UID,
        gameId: pub.id,
        status: "completed",
        rating: 8,
        review: "PUBLIC_REVIEW_MARKER отличная игра",
        isPublic: true,
        finishedAt: new Date("2025-03-01"),
      });
      await tx.insert(gameLogs).values({
        userId: UID,
        gameId: priv.id,
        status: "playing",
        isPublic: false,
      });
      await tx
        .insert(favorites)
        .values({ userId: UID, gameId: pub.id, position: 1 });
    });

    // --- direct query checks (anon-scoped) ---
    const profile = await getPublicProfile(USERNAME);
    check(profile?.username === USERNAME, `getPublicProfile("${USERNAME}") found`);

    const pubLogs = await getPublicLogs(UID);
    check(
      pubLogs.length === 1 && pubLogs[0].game.name === publicGameName,
      `getPublicLogs (anon) returns ONLY the public log (${pubLogs.length})`,
    );
    check(
      !pubLogs.some((l) => l.game.name === privateGameName),
      `RLS: private "${privateGameName}" log hidden from public view`,
    );

    const favs = await getPublicFavorites(UID);
    check(favs.length === 1, `getPublicFavorites -> ${favs.length}`);

    const missing = await getPublicProfile("no_such_user_xyz");
    check(missing === null, `getPublicProfile(unknown) -> null`);

    // --- HTTP render checks ---
    const res = await fetch(`${BASE}/${USERNAME}`, { redirect: "manual" });
    const body = await res.text();
    check(res.status === 200, `GET /${USERNAME} -> 200 (got ${res.status})`);
    // React inserts `<!-- -->` between the literal "@" and {username}.
    check(
      new RegExp(`@(<!--\\s*-->)?${USERNAME}`).test(body),
      `profile shows @${USERNAME}`,
    );
    check(body.includes("Player A"), `profile shows display name`);
    check(body.includes(publicGameName), `profile shows public game`);
    check(body.includes("PUBLIC_REVIEW_MARKER"), `profile shows public review`);
    check(
      !body.includes(privateGameName),
      `profile does NOT leak private game "${privateGameName}"`,
    );
    check(body.includes("Дневник"), `profile shows diary section`);

    const notFound = await fetch(`${BASE}/no_such_user_xyz`, {
      redirect: "manual",
    });
    check(notFound.status === 404, `GET /unknown -> 404 (got ${notFound.status})`);

    const og = await fetch(`${BASE}/${USERNAME}/opengraph-image`, {
      redirect: "manual",
    });
    check(
      og.status === 200 && (og.headers.get("content-type") ?? "").includes("image"),
      `OG image -> 200 image (${og.status}, ${og.headers.get("content-type")})`,
    );
  } finally {
    await admin`delete from auth.users where id = ${UID}`.catch(() => {});
    await admin.end();
  }

  console.log(
    failures === 0 ? "\n🎉 Этап 2 прошёл." : `\n💥 Провалов: ${failures}`,
  );
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error("\nStage-2 test crashed:\n", e);
  process.exit(1);
});
