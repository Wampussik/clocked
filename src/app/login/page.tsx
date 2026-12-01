import { redirect } from "next/navigation";

import { getUser } from "@/lib/auth";
import { Logo } from "@/components/logo";
import { LoginForm } from "./login-form";

export default async function LoginPage() {
  const user = await getUser();
  if (user) redirect("/library");

  return (
    <main className="relative flex min-h-svh flex-col items-center justify-center overflow-hidden px-6 py-12">
      <div className="bg-glow pointer-events-none absolute inset-0 -z-10" />
      <div className="bg-grid pointer-events-none absolute inset-0 -z-10 opacity-40 [mask-image:radial-gradient(70%_50%_at_50%_0%,black,transparent)]" />

      <div className="flex w-full max-w-sm flex-col items-center gap-8">
        <div className="flex flex-col items-center gap-4 text-center">
          <Logo className="size-12 rounded-2xl" />
          <div className="flex flex-col gap-2">
            <h1 className="font-heading text-4xl font-bold tracking-tight text-gradient">
              Clocked
            </h1>
            <p className="max-w-xs text-sm text-balance text-muted-foreground">
              Твой личный трекер прохождения игр. Статусы, оценки, рецензии и
              публичная витрина по ссылке.
            </p>
          </div>
        </div>

        <LoginForm />

        <p className="text-center text-xs text-muted-foreground">
          Вход по ссылке из письма — пароль не нужен.
        </p>
      </div>
    </main>
  );
}
