import Link from "next/link";
import { LogOut } from "lucide-react";

import { getUser } from "@/lib/auth";
import { getMyProfile } from "@/lib/db/queries";
import { signOut } from "@/app/actions/auth";
import { Logo } from "@/components/logo";
import { ModeToggle } from "@/components/mode-toggle";
import { Button } from "@/components/ui/button";

export async function SiteHeader() {
  const user = await getUser();
  if (!user) return null;

  const profile = await getMyProfile(user.id);
  const label = profile?.displayName || profile?.username || "профиль";
  const initial = label.charAt(0).toUpperCase();

  return (
    <header className="sticky top-0 z-40 border-b bg-background/70 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-4">
        <Link href="/library" className="flex items-center gap-2.5">
          <Logo />
          <span className="font-heading text-lg font-bold tracking-tight">
            Clocked
          </span>
        </Link>

        <nav className="flex items-center gap-1.5">
          <ModeToggle />
          <Link
            href="/settings"
            className="flex items-center gap-2 rounded-full border py-1 pr-3 pl-1 text-sm transition-colors hover:bg-accent"
          >
            <span className="flex size-7 items-center justify-center rounded-full bg-primary/15 text-xs font-semibold text-primary">
              {initial}
            </span>
            <span className="hidden max-w-32 truncate sm:inline">
              @{profile?.username}
            </span>
          </Link>
          <form action={signOut}>
            <Button variant="ghost" size="icon-sm" type="submit">
              <LogOut className="size-4" />
              <span className="sr-only">Выйти</span>
            </Button>
          </form>
        </nav>
      </div>
    </header>
  );
}
