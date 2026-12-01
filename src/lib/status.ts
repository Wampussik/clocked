import type { GameStatus } from "@/lib/db/schema";

/** Ordered statuses with RU labels (primary audience). */
export const STATUSES: { value: GameStatus; label: string }[] = [
  { value: "planned", label: "Запланировано" },
  { value: "playing", label: "Прохожу" },
  { value: "completed", label: "Пройдено" },
  { value: "dropped", label: "Дропнуто" },
];

export const STATUS_LABEL: Record<GameStatus, string> = {
  planned: "Запланировано",
  playing: "Прохожу",
  completed: "Пройдено",
  dropped: "Дропнуто",
};

/** Badge colour classes per status (light + dark). */
export const STATUS_BADGE: Record<GameStatus, string> = {
  planned:
    "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300",
  playing:
    "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
  completed:
    "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  dropped:
    "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300",
};

export const STATUS_VALUES = STATUSES.map((s) => s.value) as [
  GameStatus,
  ...GameStatus[],
];
