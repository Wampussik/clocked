import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

import {
  getPublicFavorites,
  getPublicLogs,
  getPublicProfile,
} from "@/lib/db/queries";
import { STATUS_BADGE, STATUS_LABEL } from "@/lib/status";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/logo";
import { RatingHistogram } from "@/components/rating-histogram";
import { RatingStars } from "@/components/rating-stars";

type Params = Promise<{ username: string }>;

const dateFmt = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { username } = await params;
  const profile = await getPublicProfile(username);
  if (!profile) return { title: "Профиль не найден · Clocked" };

  const name = profile.displayName || profile.username;
  const title = `${name} · Clocked`;
  const description =
    profile.bio || `Игровой профиль @${profile.username} на Clocked`;

  return {
    title,
    description,
    openGraph: { title, description, type: "profile" },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function ProfilePage({ params }: { params: Params }) {
  const { username } = await params;
  const profile = await getPublicProfile(username);
  if (!profile) notFound();

  const [logs, favs] = await Promise.all([
    getPublicLogs(profile.id),
    getPublicFavorites(profile.id),
  ]);

  const completed = logs.filter((l) => l.status === "completed").length;
  const playing = logs.filter((l) => l.status === "playing").length;
  const ratings = logs
    .filter((l) => l.rating != null)
    .map((l) => l.rating as number);
  const avg =
    ratings.length > 0 ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 0;

  const name = profile.displayName || profile.username;
  const initial = name.charAt(0).toUpperCase();

  const stats = [
    { label: "Всего", value: logs.length },
    { label: "Пройдено", value: completed },
    { label: "Прохожу", value: playing },
    {
      label: "Оценка",
      value: ratings.length > 0 ? (avg / 2).toFixed(1) : "—",
    },
  ];

  return (
    <div className="relative min-h-svh">
      <div className="bg-glow pointer-events-none absolute inset-x-0 top-0 -z-10 h-72 opacity-70" />

      <main className="mx-auto flex max-w-3xl flex-col gap-8 px-4 py-10">
        {/* Identity */}
        <section className="flex flex-col items-center gap-4 text-center">
          <span className="flex size-20 items-center justify-center rounded-3xl bg-primary/15 text-3xl font-bold text-primary">
            {initial}
          </span>
          <div className="flex flex-col gap-1">
            <h1 className="font-heading text-3xl font-bold tracking-tight">
              {name}
            </h1>
            <p className="text-sm text-muted-foreground">@{profile.username}</p>
          </div>
          {profile.bio && (
            <p className="max-w-md text-sm text-balance text-muted-foreground">
              {profile.bio}
            </p>
          )}
        </section>

        {/* Stats */}
        <section className="grid grid-cols-4 gap-2">
          {stats.map((s) => (
            <div
              key={s.label}
              className="flex flex-col items-center gap-0.5 rounded-2xl border bg-card py-4"
            >
              <span className="font-heading text-2xl font-bold">{s.value}</span>
              <span className="text-xs text-muted-foreground">{s.label}</span>
            </div>
          ))}
        </section>

        {/* Favorites */}
        {favs.length > 0 && (
          <section className="flex flex-col gap-3">
            <h2 className="font-heading text-sm font-semibold">Любимое</h2>
            <div className="grid grid-cols-5 gap-2 sm:gap-3">
              {favs.map((f) => (
                <div
                  key={f.gameId}
                  className="relative aspect-[3/4] overflow-hidden rounded-xl border bg-muted"
                  title={f.game.name}
                >
                  {f.game.coverUrl ? (
                    <Image
                      src={f.game.coverUrl}
                      alt={f.game.name}
                      fill
                      quality={90}
                      sizes="(max-width: 640px) 45vw, 340px"
                      className="object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center p-1 text-center text-xs text-muted-foreground">
                      {f.game.name}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Ratings distribution */}
        <RatingHistogram ratings={ratings} />

        {/* Diary */}
        <section className="flex flex-col gap-3">
          <h2 className="font-heading text-sm font-semibold">Дневник</h2>
          {logs.length === 0 ? (
            <p className="rounded-2xl border border-dashed py-12 text-center text-sm text-muted-foreground">
              Пока нет опубликованных игр.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {logs.map((log) => (
                <li
                  key={log.id}
                  className="flex gap-3 rounded-2xl border bg-card p-3"
                >
                  <div className="relative h-24 w-16 shrink-0 overflow-hidden rounded-lg bg-muted">
                    {log.game.coverUrl ? (
                      <Image
                        src={log.game.coverUrl}
                        alt={log.game.name}
                        fill
                        quality={90}
                        sizes="180px"
                        className="object-cover"
                      />
                    ) : null}
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{log.game.name}</span>
                      <span
                        className={cn(
                          "rounded-md px-1.5 py-0.5 text-[11px] font-medium",
                          STATUS_BADGE[log.status],
                        )}
                      >
                        {STATUS_LABEL[log.status]}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      {log.rating != null && (
                        <RatingStars value={log.rating} readOnly />
                      )}
                      {log.platform && (
                        <span className="text-xs text-muted-foreground">
                          {log.platform}
                        </span>
                      )}
                      {log.finishedAt && (
                        <span className="text-xs text-muted-foreground">
                          {dateFmt.format(new Date(log.finishedAt))}
                        </span>
                      )}
                    </div>
                    {log.review && (
                      <p className="text-sm whitespace-pre-line text-muted-foreground">
                        {log.review}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Footer CTA */}
        <footer className="flex items-center justify-center gap-2 border-t pt-6 text-sm text-muted-foreground">
          <Link href="/" className="flex items-center gap-2 hover:text-foreground">
            <Logo className="size-6 rounded-lg" />
            <span>
              Сделано на <span className="font-semibold">Clocked</span>
            </span>
          </Link>
        </footer>
      </main>
    </div>
  );
}
