import Link from "next/link";

import { requireUser } from "@/lib/auth";
import {
  getMyFavoriteGameIds,
  getMyLogs,
  getMyProfile,
} from "@/lib/db/queries";
import { AddGameDialog } from "@/components/add-game-dialog";
import { LibraryGames } from "@/components/library-games";

export default async function LibraryPage() {
  const user = await requireUser();

  const [logs, favoriteIds, profile] = await Promise.all([
    getMyLogs(user.id),
    getMyFavoriteGameIds(user.id),
    getMyProfile(user.id),
  ]);

  const needsUsername = profile?.username.startsWith("user_") ?? false;

  return (
    <div className="relative">
      <div className="bg-glow pointer-events-none absolute inset-x-0 top-0 -z-10 h-64 opacity-60" />

      <main className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-8">
        {needsUsername && (
          <div className="rounded-xl border border-amber-400/40 bg-amber-400/10 px-4 py-3 text-sm">
            Задай себе username в{" "}
            <Link href="/settings" className="font-semibold underline">
              настройках
            </Link>{" "}
            — он будет в адресе твоего публичного профиля.
          </div>
        )}

        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h1 className="font-heading text-3xl font-bold tracking-tight">
              Мой список
            </h1>
            <p className="text-sm text-muted-foreground">
              {logs.length > 0
                ? `${logs.length} ${plural(logs.length, ["игра", "игры", "игр"])} в коллекции`
                : "Пока пусто — добавь первую игру"}
            </p>
          </div>
          <AddGameDialog />
        </div>

        <LibraryGames logs={logs} favoriteIds={favoriteIds} />
      </main>
    </div>
  );
}

/** Russian pluralisation helper. */
function plural(n: number, forms: [string, string, string]): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return forms[0];
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return forms[1];
  return forms[2];
}
