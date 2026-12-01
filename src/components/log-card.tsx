"use client";

import { useState } from "react";
import Image from "next/image";
import { Star } from "lucide-react";

import type { LogWithGame } from "@/lib/db/queries";
import { STATUS_BADGE, STATUS_LABEL } from "@/lib/status";
import { cn } from "@/lib/utils";
import { RatingStars } from "@/components/rating-stars";
import { EditLogDialog } from "@/components/edit-log-dialog";

export function LogCard({
  log,
  isFavorite = false,
}: {
  log: LogWithGame;
  isFavorite?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const { game } = log;
  const releaseYear = game.firstReleaseDate
    ? new Date(game.firstReleaseDate).getFullYear()
    : null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="group relative aspect-[3/4] w-full cursor-pointer overflow-hidden rounded-xl border bg-muted text-left shadow-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-lg hover:ring-2 hover:ring-primary/40"
      >
        {game.coverUrl ? (
          <Image
            src={game.coverUrl}
            alt={game.name}
            fill
            quality={90}
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 460px"
            className="object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center bg-gradient-to-br from-primary/25 to-primary/5 p-3">
            <span className="text-4xl font-bold text-primary/60">
              {game.name.charAt(0)}
            </span>
          </div>
        )}

        {/* Bottom gradient for legibility */}
        <div className="absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-black/85 via-black/40 to-transparent" />

        {/* Status chip */}
        <span
          className={cn(
            "absolute top-2 left-2 rounded-md px-1.5 py-0.5 text-[11px] font-medium shadow-sm backdrop-blur",
            STATUS_BADGE[log.status],
          )}
        >
          {STATUS_LABEL[log.status]}
        </span>

        <div className="absolute top-2 right-2 flex items-center gap-1">
          {!log.isPublic && (
            <span className="rounded-md bg-black/55 px-1.5 py-0.5 text-[10px] text-white backdrop-blur">
              скрыто
            </span>
          )}
          {isFavorite && (
            <span className="flex size-5 items-center justify-center rounded-md bg-black/45 backdrop-blur">
              <Star className="size-3 fill-amber-400 text-amber-400" />
            </span>
          )}
        </div>

        {/* Title + meta */}
        <div className="absolute inset-x-0 bottom-0 flex flex-col gap-1 p-2.5">
          <p className="line-clamp-2 text-sm leading-tight font-semibold text-white drop-shadow">
            {game.name}
          </p>
          <div className="flex items-center justify-between gap-2">
            {releaseYear && (
              <span className="text-[11px] text-white/70">{releaseYear}</span>
            )}
            {log.rating != null && (
              <RatingStars value={log.rating} readOnly className="scale-90" />
            )}
          </div>
        </div>
      </button>

      <EditLogDialog
        log={log}
        open={open}
        onOpenChange={setOpen}
        isFavorite={isFavorite}
      />
    </>
  );
}
