"use client";

import type { GameStatus } from "@/lib/db/schema";
import { STATUSES } from "@/lib/status";
import { cn } from "@/lib/utils";

interface StatusFilterProps {
  current?: GameStatus;
  counts: Record<GameStatus, number> & { all: number };
  onChange: (status?: GameStatus) => void;
}

/** Client-side status filter — switching is instant, no server round-trip. */
export function StatusFilter({ current, counts, onChange }: StatusFilterProps) {
  const items: { value?: GameStatus; label: string; count: number }[] = [
    { value: undefined, label: "Все", count: counts.all },
    ...STATUSES.map((s) => ({
      value: s.value,
      label: s.label,
      count: counts[s.value],
    })),
  ];

  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((item) => {
        const active = current === item.value;
        return (
          <button
            key={item.label}
            type="button"
            onClick={() => onChange(item.value)}
            className={cn(
              "cursor-pointer rounded-lg border px-3 py-1.5 text-sm transition-colors",
              active
                ? "border-primary bg-primary text-primary-foreground shadow-sm"
                : "border-input hover:bg-accent",
            )}
          >
            {item.label}
            <span
              className={cn(
                "ml-1.5 text-xs",
                active ? "text-primary-foreground/70" : "text-muted-foreground",
              )}
            >
              {item.count}
            </span>
          </button>
        );
      })}
    </div>
  );
}
