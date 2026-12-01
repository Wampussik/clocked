import { z } from "zod";

/**
 * Server-only environment variables. Validated once at import time so the app
 * fails fast with a clear message when something is missing or malformed.
 *
 * Do NOT import this module from Client Components — it reads secrets. Public
 * values (NEXT_PUBLIC_*) are safe to read directly via `process.env` in the
 * browser; they are duplicated here only for server-side validation.
 */
const serverSchema = z.object({
  // Postgres — pooled connection for app runtime (pgbouncer, transaction mode).
  DATABASE_URL: z.string().url(),
  // Postgres — direct connection used by drizzle-kit migrations (optional in
  // runtime; required locally to run migrations).
  DIRECT_URL: z.string().url().optional(),

  // Supabase (new API key format: sb_publishable_… / sb_secret_…).
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  // Server-only admin key. Optional until we do privileged Supabase-client work
  // (empty string in .env is treated as "unset").
  SUPABASE_SECRET_KEY: z
    .string()
    .optional()
    .transform((v) => (v ? v : undefined)),

  // RAWG (https://rawg.io/apidocs) — game data source.
  RAWG_API_KEY: z.string().min(1),

  // Public site URL — used for magic-link redirects and OG tags.
  NEXT_PUBLIC_SITE_URL: z.string().url().default("http://localhost:3000"),

  // Email (Resend) — only needed from Stage 3 onwards.
  RESEND_API_KEY: z.string().optional(),
});

export type ServerEnv = z.infer<typeof serverSchema>;

let cached: ServerEnv | null = null;

/** Lazily parse & cache the server environment. */
export function getServerEnv(): ServerEnv {
  if (cached) return cached;
  const parsed = serverSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `  - ${i.path.join(".")}: ${i.message}`)
      .join("\n");
    throw new Error(`Invalid environment variables:\n${issues}`);
  }
  cached = parsed.data;
  return cached;
}
