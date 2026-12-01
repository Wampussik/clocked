"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { updateProfile } from "@/app/actions/profile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

interface SettingsFormProps {
  initial: { username: string; displayName: string; bio: string };
}

export function SettingsForm({ initial }: SettingsFormProps) {
  const router = useRouter();
  const [username, setUsername] = useState(initial.username);
  const [displayName, setDisplayName] = useState(initial.displayName);
  const [bio, setBio] = useState(initial.bio);
  const [saving, setSaving] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await updateProfile({
      username: username.trim(),
      displayName: displayName || null,
      bio: bio || null,
    });
    setSaving(false);
    if (res.ok) {
      toast.success("Профиль сохранён");
      router.refresh();
    } else {
      toast.error(res.error);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="username">Username</Label>
        <Input
          id="username"
          required
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="latin_letters_digits"
        />
        <p className="text-xs text-muted-foreground">
          Публичный адрес профиля: /{username || "username"}
        </p>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="displayName">Отображаемое имя</Label>
        <Input
          id="displayName"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          placeholder="Как тебя показывать"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="bio">О себе</Label>
        <Textarea
          id="bio"
          rows={3}
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          placeholder="Пара слов о себе"
        />
      </div>

      <Button type="submit" disabled={saving} className="self-start">
        {saving && <Loader2 className="size-4 animate-spin" />}
        Сохранить
      </Button>
    </form>
  );
}
