// Shared helpers for Biblemates edge functions (Deno).
import { createClient, type SupabaseClient } from "jsr:@supabase/supabase-js@2";

export function adminClient(): SupabaseClient {
  return createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );
}

/** Functions are deployed with --no-verify-jwt; callers must send x-function-secret. */
export function isAuthorized(req: Request): boolean {
  const expected = Deno.env.get("FUNCTION_SECRET");
  return !!expected && req.headers.get("x-function-secret") === expected;
}
