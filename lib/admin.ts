// Server helper: only a real admin gets through. "Logged in" is NOT enough.
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase-server";

export async function requireAdmin() {
  const supabase = supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (!isAdmin) redirect("/not-admin");
  return { supabase, user };
}

export async function audit(supabase: ReturnType<typeof supabaseServer>, actor: string, action: string, eventId?: string) {
  await supabase.from("audit_log").insert({ actor, action, event_id: eventId ?? null });
}
