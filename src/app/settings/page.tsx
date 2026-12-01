import Link from "next/link";
import { ExternalLink } from "lucide-react";

import { requireUser } from "@/lib/auth";
import { getMyProfile } from "@/lib/db/queries";
import { SettingsForm } from "./settings-form";

export default async function SettingsPage() {
  const user = await requireUser();
  const profile = await getMyProfile(user.id);

  return (
    <main className="mx-auto flex max-w-xl flex-col gap-6 px-4 py-8">
      <div className="flex flex-col gap-1">
        <h1 className="font-heading text-3xl font-bold tracking-tight">
          Настройки профиля
        </h1>
        <p className="text-sm text-muted-foreground">
          Это увидят те, кому ты дашь ссылку на профиль.
        </p>
      </div>

      <div className="rounded-2xl border bg-card p-6 shadow-sm">
        <SettingsForm
          initial={{
            username: profile?.username ?? "",
            displayName: profile?.displayName ?? "",
            bio: profile?.bio ?? "",
          }}
        />
      </div>

      {profile && (
        <Link
          href={`/${profile.username}`}
          className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ExternalLink className="size-4" />
          Открыть мой публичный профиль
        </Link>
      )}
    </main>
  );
}
