import { createClient } from "@supabase/supabase-js";

/**
 * Service-role client for trusted server jobs (e.g. AI enrichment) only.
 * Bypasses RLS — never import this from client code or expose its key.
 */
export function createAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      db: { schema: process.env.NEXT_PUBLIC_DB_SCHEMA || "stash" },
      auth: { persistSession: false, autoRefreshToken: false },
    }
  );
}
