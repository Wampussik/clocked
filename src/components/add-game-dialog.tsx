"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2, Plus, Search } from "lucide-react";
import { toast } from "sonner";

import { searchGamesAction, type GameSearchResult } from "@/app/actions/games";
import { addLog } from "@/app/actions/logs";
import type { GameStatus } from "@/lib/db/schema";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { StatusPicker } from "@/components/status-picker";

function year(released: string | null) {
  return released ? released.slice(0, 4) : "—";
}

export function AddGameDialog() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState("");
  const [results, setResults] = useState<GameSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [selected, setSelected] = useState<GameSearchResult | null>(null);
  const [status, setStatus] = useState<GameStatus>("planned");
  const [submitting, setSubmitting] = useState(false);

  // Debounced search. State updates happen only inside the async timeout
  // (clearing on short input is handled in the change handler below).
  useEffect(() => {
    if (selected) return;
    const q = term.trim();
    if (q.length < 2) return;
    const id = setTimeout(async () => {
      setSearching(true);
      try {
        setResults(await searchGamesAction(q));
      } catch {
        toast.error("Ошибка поиска");
      } finally {
        setSearching(false);
      }
    }, 350);
    return () => clearTimeout(id);
  }, [term, selected]);

  function onTermChange(value: string) {
    setTerm(value);
    if (value.trim().length < 2) {
      setResults([]);
      setSearching(false);
    }
  }

  function reset() {
    setTerm("");
    setResults([]);
    setSelected(null);
    setStatus("planned");
  }

  async function onAdd() {
    if (!selected) return;
    setSubmitting(true);
    try {
      await addLog({ rawgId: selected.rawgId, status });
      toast.success(`«${selected.name}» добавлена в список`);
      setOpen(false);
      reset();
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Не удалось добавить");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus className="size-4" />
        Добавить игру
      </Button>

      <Dialog
        open={open}
        onOpenChange={(o) => {
          setOpen(o);
          if (!o) reset();
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Добавить игру</DialogTitle>
            <DialogDescription>
              {selected
                ? "Выбери статус прохождения."
                : "Найди игру в базе RAWG."}
            </DialogDescription>
          </DialogHeader>

          {!selected ? (
            <div className="flex flex-col gap-3">
              <div className="relative">
                <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  autoFocus
                  placeholder="Например, Elden Ring"
                  className="pl-8"
                  value={term}
                  onChange={(e) => onTermChange(e.target.value)}
                />
              </div>

              <div className="max-h-80 overflow-y-auto">
                {searching && (
                  <div className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
                    <Loader2 className="size-4 animate-spin" /> Ищем…
                  </div>
                )}
                {!searching && term.trim().length >= 2 && results.length === 0 && (
                  <p className="py-6 text-center text-sm text-muted-foreground">
                    Ничего не найдено
                  </p>
                )}
                <ul className="flex flex-col gap-1">
                  {results.map((g) => (
                    <li key={g.rawgId}>
                      <button
                        type="button"
                        onClick={() => setSelected(g)}
                        className="flex w-full cursor-pointer items-center gap-3 rounded-lg p-2 text-left hover:bg-accent"
                      >
                        <div className="relative h-14 w-10 shrink-0 overflow-hidden rounded bg-muted">
                          {g.coverUrl && (
                            <Image
                              src={g.coverUrl}
                              alt=""
                              fill
                              quality={90}
                              sizes="120px"
                              className="object-cover"
                            />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">
                            {g.name}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {year(g.released)}
                            {g.platforms.length > 0 &&
                              ` · ${g.platforms.slice(0, 3).join(", ")}`}
                          </p>
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              <div className="flex items-center gap-3">
                <div className="relative h-20 w-14 shrink-0 overflow-hidden rounded bg-muted">
                  {selected.coverUrl && (
                    <Image
                      src={selected.coverUrl}
                      alt=""
                      fill
                      quality={90}
                      sizes="160px"
                      className="object-cover"
                    />
                  )}
                </div>
                <div>
                  <p className="font-medium">{selected.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {year(selected.released)}
                  </p>
                </div>
              </div>

              <StatusPicker
                value={status}
                onChange={setStatus}
              />

              <div className="flex justify-between gap-2">
                <Button
                  variant="ghost"
                  onClick={() => setSelected(null)}
                  disabled={submitting}
                >
                  <ArrowLeft className="size-4" />
                  Назад
                </Button>
                <Button onClick={onAdd} disabled={submitting}>
                  {submitting && <Loader2 className="size-4 animate-spin" />}
                  Добавить
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
