// Server helper for client pages: a client may open an event only if
// (1) they are signed in, (2) they entered a valid code before (gallery_access row),
// (3) the event still has an active, non-revoked link.
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase-server";
import { supabaseAdmin } from "@/lib/supabase-admin";

export async function requireClientEvent(eventId: string) {
  const { data: { user } } = await supabaseServer().auth.getUser();
  if (!user) redirect("/selection");
  const db = supabaseAdmin(); // clients have no DB access, so the server checks everything
  const [{ data: access }, { data: link }, { data: event }] = await Promise.all([
    db.from("gallery_access").select("id").eq("event_id", eventId).eq("user_id", user.id).maybeSingle(),
    db.from("gallery_links").select("id").eq("event_id", eventId).eq("revoked", false).limit(1).maybeSingle(),
    db.from("events").select("id,title,client_name,selection_limit,deadline,status").eq("id", eventId).maybeSingle(),
  ]);
  if (!access || !link || !event || !["open", "submitted"].includes(event.status)) redirect("/selection");
  return { db, user, event };
}
