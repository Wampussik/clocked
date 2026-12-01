import { config } from "dotenv";

config({ path: ".env.local", override: true });

const BASE = "http://localhost:3100";
const TEST_UID = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
const TEST_EMAIL = "clocked-ui@example.com";
const TEST_PASSWORD = "Test123456!";
const TEST_USERNAME = "e2e_tester";

let failures = 0;
function check(cond: boolean, msg: string) {
  console.log(`${cond ? "✅" : "❌"} ${msg}`);
  if (!cond) failures++;
}

async function main() {
  const { default: postgres } = await import("postgres");
  const { default: bcrypt } = await import("bcryptjs");
  const { eq, sql } = await import("drizzle-orm");
  const { createClient } = await import("@supabase/supabase-js");
  const { createServerClient } = await import("@supabase/ssr");
  const { withRls } = await import("../src/lib/db");
  const { games, gameLogs, profiles } = await import("../src/lib/db/schema");
  const { getGameByRawgId, searchGames } = await import(
    "../src/lib/games/client"
  );
  const { toGameCache } = await import("../src/lib/games/types");

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
  const admin = postgres(process.env.DIRECT_URL!, { prepare: false });

  try {
    // --- seed confirmed user with a bcrypt password ---
    await admin`delete from auth.users where id = ${TEST_UID}`;
    const hash = bcrypt.hashSync(TEST_PASSWORD, 10);
    await admin`
      insert into auth.users
        (id, instance_id, aud, role, email, encrypted_password,
         email_confirmed_at, created_at, updated_at,
         raw_app_meta_data, raw_user_meta_data,
         confirmation_token, recovery_token, email_change_token_new, email_change)
      values
        (${TEST_UID}, '00000000-0000-0000-0000-000000000000',
         'authenticated', 'authenticated', ${TEST_EMAIL}, ${hash},
         now(), now(), now(),
         '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
         '', '', '', '')`;

    // set a real username + seed one game log
    await withRls(TEST_UID, (tx) =>
      tx
        .update(profiles)
        .set({ username: TEST_USERNAME, displayName: "E2E" })
        .where(eq(profiles.id, TEST_UID)),
    );
    const pick = (await searchGames("hollow knight", 1))[0];
    const rawg = await getGameByRawgId(pick.id);
    const cache = toGameCache(rawg!);
    await withRls(TEST_UID, async (tx) => {
      const [g] = await tx
        .insert(games)
        .values(cache)
        .onConflictDoUpdate({
          target: games.rawgId,
          set: { ...cache, syncedAt: sql`now()` },
        })
        .returning({ id: games.id });
      await tx
        .insert(gameLogs)
        .values({ userId: TEST_UID, gameId: g.id, status: "playing" });
    });

    // --- sign in to get real tokens ---
    const supabase = createClient(url, key, {
      auth: { persistSession: false },
    });
    const { data, error } = await supabase.auth.signInWithPassword({
      email: TEST_EMAIL,
      password: TEST_PASSWORD,
    });
    check(!error && !!data.session, `signInWithPassword -> session`);
    if (!data.session) throw new Error(`sign-in failed: ${error?.message}`);

    // --- let @supabase/ssr generate the exact auth cookies ---
    const captured: { name: string; value: string }[] = [];
    const sc = createServerClient(url, key, {
      cookies: {
        getAll: () => [],
        setAll: (list) =>
          list.forEach((c) => captured.push({ name: c.name, value: c.value })),
      },
    });
    await sc.auth.setSession({
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
    });
    check(captured.length > 0, `session cookie(s) generated (${captured.length})`);
    const cookie = captured.map((c) => `${c.name}=${c.value}`).join("; ");

    // --- render authed pages ---
    const lib = await fetch(`${BASE}/library`, {
      headers: { cookie },
      redirect: "manual",
    });
    const libBody = await lib.text();
    check(lib.status === 200, `/library -> 200 (got ${lib.status})`);
    check(libBody.includes("Мой список"), `/library shows "Мой список"`);
    check(libBody.includes("Hollow Knight"), `/library shows the seeded game`);
    check(libBody.includes(TEST_USERNAME), `/library header shows @${TEST_USERNAME}`);
    check(libBody.includes("Прохожу"), `/library shows status badge "Прохожу"`);

    const settings = await fetch(`${BASE}/settings`, {
      headers: { cookie },
      redirect: "manual",
    });
    const setBody = await settings.text();
    check(settings.status === 200, `/settings -> 200 (got ${settings.status})`);
    check(
      setBody.includes("Настройки профиля") && setBody.includes(TEST_USERNAME),
      `/settings shows form with username`,
    );

    // --- redirects for an authed user ---
    const root = await fetch(`${BASE}/`, { headers: { cookie }, redirect: "manual" });
    check(
      root.status === 307 && (root.headers.get("location") ?? "").endsWith("/library"),
      `/ redirects authed user to /library`,
    );
    const login = await fetch(`${BASE}/login`, {
      headers: { cookie },
      redirect: "manual",
    });
    check(
      login.status === 307 &&
        (login.headers.get("location") ?? "").endsWith("/library"),
      `/login redirects authed user to /library`,
    );

    // --- unauth still protected ---
    const libNoCookie = await fetch(`${BASE}/library`, { redirect: "manual" });
    check(
      libNoCookie.status === 307 &&
        (libNoCookie.headers.get("location") ?? "").includes("/login"),
      `/library without cookie -> /login`,
    );
  } finally {
    await admin`delete from auth.users where id = ${TEST_UID}`.catch(() => {});
    await admin.end();
  }

  console.log(
    failures === 0 ? "\n🎉 UI-рендер прошёл." : `\n💥 Провалов: ${failures}`,
  );
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error("\nUI test crashed:\n", e);
  process.exit(1);
});
