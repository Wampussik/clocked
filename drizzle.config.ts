import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

// Load local secrets for CLI runs (drizzle-kit doesn't read .env.local itself).
config({ path: ".env.local" });

export default defineConfig({
  schema: "./src/lib/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    // Prefer the direct connection for migrations; fall back to the pooled one.
    url: process.env.DIRECT_URL ?? process.env.DATABASE_URL!,
  },
  // Only manage the public schema; auth/storage are owned by Supabase.
  schemaFilter: ["public"],
  // Supabase roles (anon, authenticated, service_role) already exist — don't
  // let drizzle-kit try to create or drop them.
  entities: {
    roles: { provider: "supabase" },
  },
  verbose: true,
  strict: true,
});
