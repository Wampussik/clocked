"use client";

import { useState } from "react";
import { Loader2, MailCheck } from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function LoginForm() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    });

    setLoading(false);
    if (error) setError(error.message);
    else setSent(true);
  }

  if (sent) {
    return (
      <div className="flex w-full flex-col items-center gap-3 rounded-2xl border bg-card/80 p-6 text-center shadow-sm backdrop-blur">
        <span className="flex size-11 items-center justify-center rounded-full bg-emerald-500/15">
          <MailCheck className="size-6 text-emerald-500" />
        </span>
        <p className="text-sm">
          Отправили ссылку для входа на <strong>{email}</strong>. Открой письмо
          на этом устройстве.
        </p>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setSent(false);
            setEmail("");
          }}
        >
          Другой e-mail
        </Button>
      </div>
    );
  }

  return (
    <form
      onSubmit={onSubmit}
      className="flex w-full flex-col gap-3 rounded-2xl border bg-card/80 p-6 shadow-sm backdrop-blur"
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="email">E-mail</Label>
        <Input
          id="email"
          type="email"
          required
          autoComplete="email"
          placeholder="you@example.com"
          className="h-10"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <Button type="submit" disabled={loading} size="lg" className="h-10">
        {loading && <Loader2 className="size-4 animate-spin" />}
        Прислать ссылку
      </Button>
    </form>
  );
}
