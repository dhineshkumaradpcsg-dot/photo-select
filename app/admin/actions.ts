"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin, audit } from "@/lib/admin";
import { supabaseServer } from "@/lib/supabase-server";
import { hashCode, randomCode } from "@/lib/code";
import { deleteEventFiles } from "@/lib/r2";

export async function createEvent(formData: FormData) {
  const { supabase, user } = await requireAdmin();
  const title = String(formData.get("title") ?? "").trim();
  if (!title) return;
  const limit = parseInt(String(formData.get("limit") ?? ""), 10);
  const deadline = String(formData.get("deadline") ?? "");
  const { data, error } = await supabase
    .from("events")
    .insert({
      title,
      client_name: String(formData.get("client") ?? "").trim() || null,
      selection_limit: Number.isFinite(limit) ? limit : null,
      deadline: deadline ? new Date(`${deadline}T23:59:59+05:30`).toISOString() : null,
    })
    .select("id")
    .single();
  if (error || !data) throw new Error(error?.message ?? "Could not create event");
  await audit(supabase, user.id, "event_created", data.id);
  redirect(`/admin/events/${data.id}`);
}

// Makes a new code, revokes older ones. The plain code is returned ONCE, only a hash is saved.
export async function generateCode(_prev: { code: string } | null, formData: FormData) {
  const { supabase, user } = await requireAdmin();
  const eventId = String(formData.get("eventId"));
  const digits = formData.get("digits") === "8" ? 8 : 6;
  let code = "", hash = "";
  for (let i = 0; i < 10; i++) {
    code = randomCode(digits);
    hash = hashCode(code);
    const { data } = await supabase.from("gallery_links").select("id").eq("code_hash", hash).eq("revoked", false).limit(1);
    if (!data?.length) break; // unused: good
  }
  await supabase.from("gallery_links").update({ revoked: true }).eq("event_id", eventId).eq("revoked", false);
  const { error } = await supabase.from("gallery_links").insert({ event_id: eventId, code_hash: hash, code_hint: code.slice(-2) });
  if (error) throw new Error(error.message);
  await supabase.from("events").update({ status: "open" }).eq("id", eventId).eq("status", "draft");
  await audit(supabase, user.id, "link_created", eventId);
  revalidatePath(`/admin/events/${eventId}`);
  return { code };
}

export async function revokeLink(formData: FormData) {
  const { supabase, user } = await requireAdmin();
  const eventId = String(formData.get("eventId"));
  await supabase.from("gallery_links").update({ revoked: true }).eq("event_id", eventId).eq("revoked", false);
  await audit(supabase, user.id, "link_revoked", eventId);
  revalidatePath(`/admin/events/${eventId}`);
}

export async function reopenEvent(formData: FormData) {
  const { supabase, user } = await requireAdmin();
  const eventId = String(formData.get("eventId"));
  await supabase.from("events").update({ status: "open" }).eq("id", eventId).eq("status", "submitted");
  await audit(supabase, user.id, "event_reopened", eventId);
  revalidatePath(`/admin/events/${eventId}`);
}

export async function deleteEvent(formData: FormData) {
  const { supabase, user } = await requireAdmin();
  const eventId = String(formData.get("eventId"));
  // remove the event's photos from R2 first (so no files are left behind and eating free space)
  try { await deleteEventFiles(eventId); } catch (e) { console.error("R2 cleanup failed", e); }
  await supabase.from("events").delete().eq("id", eventId);
  await audit(supabase, user.id, "event_deleted", eventId);
  redirect("/admin/dashboard");
}

export async function signOut() {
  await supabaseServer().auth.signOut();
  redirect("/login");
}
