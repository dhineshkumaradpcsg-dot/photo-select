// For API routes: returns the admin's supabase client, or null if the caller is not the admin.
import { supabaseServer } from "@/lib/supabase-server";

export async function adminOrNull() {
  const supabase = supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: isAdmin } = await supabase.rpc("is_admin");
  return isAdmin ? { supabase, user } : null;
}
