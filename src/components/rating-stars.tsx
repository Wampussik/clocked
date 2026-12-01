"use client";

import { useState } from "react";
import { Star } from "lucide-react";

import { cn } from "@/lib/utils";

interface RatingStarsProps {
  /** Rating 1..10 (2 points per star), or null when unrated. */
  value: number | null;
  onChange?: (value: number | null) => void;
  readOnly?: boolean;
  className?: string;
}

/** 5 stars with half-star precision. Internal scale is 1..10 (1:1 with DB). */
export function RatingStars({
  value,
  onChange,
  readOnly,
  className,
}: RatingStarsProps) {
  const [hover, setHover] = useState<number | null>(null);
  const display = hover ?? value ?? 0;

  return (
    <div className={cn("flex items-center gap-0.5", className)}>
      {[0, 1, 2, 3, 4].map((i) => {
        const fill = Math.min(2, Math.max(0, display - i * 2)); // 0, 1 or 2
        const leftVal = i * 2 + 1;
        const rightVal = i * 2 + 2;
        return (
          <span key={i} className="relative inline-block size-5">
            <Star className="absolute inset-0 size-5 text-muted-foreground/40" />
            <span
              className="absolute inset-0 overflow-hidden"
              style={{ width: `${(fill / 2) * 100}%` }}
            >
              <Star className="size-5 fill-amber-400 text-amber-400" />
            </span>
            {!readOnly && (
              <>
                <button
                  type="button"
                  aria-label={`${leftVal} из 10`}
                  className="absolute top-0 left-0 z-10 h-full w-1/2 cursor-pointer"
                  onMouseEnter={() => setHover(leftVal)}
                  onMouseLeave={() => setHover(null)}
                  onClick={() => onChange?.(leftVal)}
                />
                <button
                  type="button"
                  aria-label={`${rightVal} из 10`}
                  className="absolute top-0 right-0 z-10 h-full w-1/2 cursor-pointer"
                  onMouseEnter={() => setHover(rightVal)}
                  onMouseLeave={() => setHover(null)}
                  onClick={() => onChange?.(rightVal)}
                />
              </>
            )}
          </span>
        );
      })}
      {readOnly ? (
        display > 0 && (
          <span className="ml-1.5 text-xs text-muted-foreground">
            {display / 2}
          </span>
        )
      ) : (
        <span className="ml-2 text-xs text-muted-foreground">
          {value ? (
            <>
              {value / 2}
              <button
                type="button"
                className="ml-1.5 cursor-pointer underline hover:text-foreground"
                onClick={() => onChange?.(null)}
              >
                сброс
              </button>
            </>
          ) : (
            "без оценки"
          )}
        </span>
      )}
    </div>
  );
}
