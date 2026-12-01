"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { toggleFavorite } from "@/app/actions/favorites";
import { deleteLog, updateLog } from "@/app/actions/logs";
import type { LogWithGame } from "@/lib/db/queries";
import type { GameStatus } from "@/lib/db/schema";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RatingStars } from "@/components/rating-stars";
import { StatusPicker } from "@/components/status-picker";

function toDateInput(d: Date | string | null): string {
  if (!d) return "";
  const date = typeof d === "string" ? new Date(d) : d;
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

interface EditLogDialogProps {
  log: LogWithGame;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isFavorite?: boolean;
}

export function EditLogDialog({
  log,
  open,
  onOpenChange,
  isFavorite = false,
}: EditLogDialogProps) {
  const router = useRouter();
  const [status, setStatus] = useState<GameStatus>(log.status);
  const [rating, setRating] = useState<number | null>(log.rating);
  const [review, setReview] = useState(log.review ?? "");
  const [platform, setPlatform] = useState(log.platform ?? "");
  const [startedAt, setStartedAt] = useState(toDateInput(log.startedAt));
  const [finishedAt, setFinishedAt] = useState(toDateInput(log.finishedAt));
  const [isPublic, setIsPublic] = useState(log.isPublic);
  const [fav, setFav] = useState(isFavorite);
  const [favLoading, setFavLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function onToggleFav() {
    setFavLoading(true);
    try {
      const res = await toggleFavorite(log.gameId);
      if (res.ok) {
        setFav(res.favorited);
        toast.success(
          res.favorited ? "Добавлено в избранное" : "Убрано из избранного",
        );
        router.refresh();
      } else {
        toast.error(res.error);
      }
    } finally {
      setFavLoading(false);
    }
  }

  async function onSave() {
    setSaving(true);
    try {
      await updateLog({
        id: log.id,
        status,
        rating,
        review: review || null,
        platform: platform || null,
        isPublic,
        startedAt: startedAt || null,
        finishedAt: finishedAt || null,
      });
      toast.success("Сохранено");
      onOpenChange(false);
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Не удалось сохранить");
    } finally {
      setSaving(false);
    }
  }

  async function onDelete() {
    if (!confirm(`Удалить лог «${log.game.name}»?`)) return;
    setDeleting(true);
    try {
      await deleteLog(log.id);
      toast.success("Удалено");
      onOpenChange(false);
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Не удалось удалить");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{log.game.name}</DialogTitle>
          <DialogDescription>Статус, оценка и рецензия.</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label>Статус</Label>
            <StatusPicker value={status} onChange={setStatus} />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label>Оценка</Label>
            <RatingStars value={rating} onChange={setRating} />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="platform">Платформа</Label>
            <Input
              id="platform"
              placeholder="PC, PS5…"
              value={platform}
              onChange={(e) => setPlatform(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="started">Начато</Label>
              <Input
                id="started"
                type="date"
                value={startedAt}
                onChange={(e) => setStartedAt(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="finished">Завершено</Label>
              <Input
                id="finished"
                type="date"
                value={finishedAt}
                onChange={(e) => setFinishedAt(e.target.value)}
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="review">Рецензия</Label>
            <Textarea
              id="review"
              rows={4}
              placeholder="Что понравилось, что нет…"
              value={review}
              onChange={(e) => setReview(e.target.value)}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="size-4 accent-primary"
                checked={isPublic}
                onChange={(e) => setIsPublic(e.target.checked)}
              />
              Показывать в публичном профиле
            </label>
            <button
              type="button"
              onClick={onToggleFav}
              disabled={favLoading}
              className={cn(
                "flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-sm transition-colors",
                fav
                  ? "border-amber-400/50 bg-amber-400/10 text-amber-600 dark:text-amber-300"
                  : "hover:bg-accent",
              )}
            >
              {favLoading ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Star
                  className={cn("size-4", fav && "fill-amber-400 text-amber-400")}
                />
              )}
              {fav ? "В избранном" : "В избранное"}
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 border-t pt-4">
            <Button
              variant="ghost"
              className="text-destructive hover:text-destructive"
              onClick={onDelete}
              disabled={deleting || saving}
            >
              {deleting ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Trash2 className="size-4" />
              )}
              Удалить
            </Button>
            <Button onClick={onSave} disabled={saving || deleting}>
              {saving && <Loader2 className="size-4 animate-spin" />}
              Сохранить
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
