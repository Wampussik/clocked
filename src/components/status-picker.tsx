"use client";

import type { GameStatus } from "@/lib/db/schema";
import { STATUSES } from "@/lib/status";
import { cn } from "@/lib/utils";

interface StatusPickerProps {
  value: GameStatus | null;
  onChange: (value: GameStatus) => void;
  className?: string;
}

/** Segmented control for picking a log status. */
export function StatusPicker({ value, onChange, className }: StatusPickerProps) {
  return (
    <div className={cn("flex flex-wrap gap-1.5", className)}>
      {STATUSES.map((s) => (
        <button
          key={s.value}
          type="button"
          onClick={() => onChange(s.value)}
          className={cn(
            "cursor-pointer rounded-lg border px-3 py-1.5 text-sm transition-colors",
            value === s.value
              ? "border-primary bg-primary text-primary-foreground shadow-sm"
              : "border-input hover:bg-accent",
          )}
        >
          {s.label}
        </button>
      ))}
    </div>
  );
}
