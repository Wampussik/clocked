"use client";

import { useMemo, useState } from "react";
import { Gamepad2 } from "lucide-react";

import type { LogWithGame } from "@/lib/db/queries";
import type { GameStatus } from "@/lib/db/schema";
import { LogCard } from "@/components/log-card";
import { StatusFilter } from "@/components/status-filter";

interface LibraryGamesProps {
  logs: LogWithGame[];
  favoriteIds: string[];
}

/**
 * Client-side filtered library grid. All logs are loaded once by the server
 * component; filtering by status happens in the browser (instant).
 */
export function LibraryGames({ logs, favoriteIds }: LibraryGamesProps) {
  const [status, setStatus] = useState<GameStatus | undefined>(undefined);

  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);

  const counts = useMemo(() => {
    const c = { planned: 0, playing: 0, completed: 0, dropped: 0, all: logs.length };
    for (const l of logs) c[l.status] += 1;
    return c;
  }, [logs]);

  const visible = useMemo(
    () => (status ? logs.filter((l) => l.status === status) : logs),
    [logs, status],
  );

  return (
    <>
      <StatusFilter current={status} counts={counts} onChange={setStatus} />

      {visible.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed py-20 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Gamepad2 className="size-7" />
          </span>
          <p className="text-sm text-muted-foreground">
            {logs.length === 0
              ? "Здесь появятся твои игры."
              : "Нет игр с этим статусом."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {visible.map((log) => (
            <LogCard
              key={log.id}
              log={log}
              isFavorite={favoriteSet.has(log.gameId)}
            />
          ))}
        </div>
      )}
    </>
  );
}
