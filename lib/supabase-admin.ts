// SERVICE ROLE client: bypasses RLS. Import ONLY in server code (route handlers).
// Never import this file in a "use client" component.
import { createClient } from "@supabase/supabase-js";

export function supabaseAdmin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  );
}
