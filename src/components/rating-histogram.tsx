import { Star } from "lucide-react";

import { cn } from "@/lib/utils";

/** Distribution of ratings (1..10 internal scale = 0.5..5 stars). */
export function RatingHistogram({ ratings }: { ratings: number[] }) {
  const counts = Array.from({ length: 10 }, (_, i) =>
    ratings.filter((r) => r === i + 1).length,
  );
  const max = Math.max(1, ...counts);
  const avg =
    ratings.length > 0
      ? ratings.reduce((a, b) => a + b, 0) / ratings.length
      : 0;

  return (
    <div className="flex flex-col gap-3 rounded-2xl border bg-card p-5">
      <div className="flex items-center justify-between">
        <h2 className="font-heading text-sm font-semibold">Оценки</h2>
        {ratings.length > 0 && (
          <span className="flex items-center gap-1 text-sm text-muted-foreground">
            <Star className="size-3.5 fill-amber-400 text-amber-400" />
            {(avg / 2).toFixed(1)} · {ratings.length}
          </span>
        )}
      </div>

      {ratings.length === 0 ? (
        <p className="py-4 text-center text-sm text-muted-foreground">
          Пока нет оценок
        </p>
      ) : (
        <div className="flex items-end gap-1.5" style={{ height: 96 }}>
          {counts.map((c, i) => (
            <div
              key={i}
              className="group relative flex flex-1 flex-col items-center justify-end"
              title={`${(i + 1) / 2}★ — ${c}`}
            >
              <span className="mb-1 text-[10px] text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100">
                {c}
              </span>
              <div
                className={cn(
                  "w-full rounded-t-sm transition-colors",
                  c > 0 ? "bg-primary" : "bg-muted",
                )}
                style={{ height: `${Math.max(3, (c / max) * 100)}%` }}
              />
            </div>
          ))}
        </div>
      )}

      <div className="flex justify-between px-0.5 text-[10px] text-muted-foreground">
        <span>0.5★</span>
        <span>2.5★</span>
        <span>5★</span>
      </div>
    </div>
  );
}
