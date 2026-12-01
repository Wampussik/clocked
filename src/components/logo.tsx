import { cn } from "@/lib/utils";

/** Clocked wordmark badge — a clock glyph in a gradient tile. */
export function Logo({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "relative inline-flex size-8 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-primary/55 text-primary-foreground shadow-sm ring-1 ring-primary/30",
        className,
      )}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="size-[18px]"
        aria-hidden
      >
        <circle cx="12" cy="12" r="7.5" />
        <path d="M12 7.75V12l2.75 1.75" />
      </svg>
    </span>
  );
}
