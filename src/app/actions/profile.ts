"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { requireUser } from "@/lib/auth";
import { withRls } from "@/lib/db";
import { profiles } from "@/lib/db/schema";

// Usernames that collide with app routes and must not be claimed.
const RESERVED = new Set([
  "login",
  "library",
  "settings",
  "auth",
  "api",
  "admin",
  "_next",
  "favicon",
  "public",
  "static",
]);

const profileSchema = z.object({
  username: z
    .string()
    .min(3, "Минимум 3 символа")
    .max(30, "Максимум 30 символов")
    .regex(/^[a-zA-Z0-9_]+$/, "Только латиница, цифры и _")
    .refine((v) => !RESERVED.has(v.toLowerCase()), "Это имя зарезервировано"),
  displayName: z.string().max(60).nullable(),
  bio: z.string().max(300).nullable(),
});

export type ProfileResult = { ok: true } | { ok: false; error: string };

export async function updateProfile(
  input: z.infer<typeof profileSchema>,
): Promise<ProfileResult> {
  const user = await requireUser();
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0].message };
  }
  const { username, displayName, bio } = parsed.data;

  try {
    await withRls(user.id, (tx) =>
      tx
        .update(profiles)
        .set({
          username,
          displayName: displayName?.trim() || null,
          bio: bio?.trim() || null,
        })
        .where(eq(profiles.id, user.id)),
    );
  } catch (err) {
    // Unique violation on username.
    if (typeof err === "object" && err && "code" in err && err.code === "23505") {
      return { ok: false, error: "Этот username уже занят" };
    }
    throw err;
  }

  revalidatePath("/settings");
  revalidatePath("/library");
  return { ok: true };
}
