// Server helpers for client pages and APIs: a client may open an event only if
// (1) they are signed in, (2) they entered a valid code before (gallery_access row),
// (3) the event still has an active, non-revoked link.
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase-server";
import { supabaseAdmin } from "@/lib/supabase-admin";

// For API routes: returns null when the person is not allowed (no redirect).
export async function getClientAccess(eventId: string) {
  const { data: { user } } = await supabaseServer().auth.getUser();
  if (!user) return null;
  const db = supabaseAdmin(); // clients have no DB access, so the server checks everything
  const [{ data: access }, { data: link }, { data: event }] = await Promise.all([
    db.from("gallery_access").select("id").eq("event_id", eventId).eq("user_id", user.id).maybeSingle(),
    db.from("gallery_links").select("id").eq("event_id", eventId).eq("revoked", false).limit(1).maybeSingle(),
    db.from("events").select("id,title,client_name,selection_limit,deadline,status,download_permission").eq("id", eventId).maybeSingle(),
  ]);
  if (!access || !link || !event || !["open", "submitted"].includes(event.status)) return null;
  return { db, user, event };
}

// For pages: same check, but sends the person back to the code screen.
export async function requireClientEvent(eventId: string) {
  const { data: { user } } = await supabaseServer().auth.getUser();
  if (!user) redirect("/selection");
  const ctx = await getClientAccess(eventId);
  if (!ctx) redirect("/selection");
  return ctx;
}

// Can the client still change anything? (event open and deadline not over)
export function lockReason(event: { status: string; deadline: string | null }) {
  if (event.status !== "open") return "This gallery is locked. Your selection has been submitted.";
  if (event.deadline && new Date(event.deadline).getTime() < Date.now()) return "The deadline has passed, so selection is closed.";
  return null;
}
