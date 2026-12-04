// Saves the client's picks. The SERVER enforces every rule (status, deadline, limit),
// the browser is never trusted.
import { NextResponse } from "next/server";
import { getClientAccess, lockReason } from "@/lib/client-access";

export const runtime = "nodejs";
const UUID = /^[0-9a-f-]{36}$/i;
const err = (message: string, status: number, extra: object = {}) => NextResponse.json({ error: message, ...extra }, { status });

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const eventId = String(body?.eventId ?? "");
  if (!UUID.test(eventId) || !Array.isArray(body?.changes)) return err("Bad request", 400);

  const ctx = await getClientAccess(eventId);
  if (!ctx) return err("Please sign in and enter your code again.", 401);
  const { db, user, event } = ctx;

  const locked = lockReason(event);
  if (locked) return err(locked, 423, { locked: true });

  // keep only valid changes: { photoId, status: "selected" | "rejected" | null }
  const changes = (body.changes as unknown[]).slice(0, 300).flatMap((c) => {
    const x = c as { photoId?: unknown; status?: unknown };
    const photoId = String(x?.photoId ?? "");
    const status = x?.status;
    if (!UUID.test(photoId)) return [];
    if (status !== "selected" && status !== "rejected" && status !== null) return [];
    return [{ photoId, status: status as "selected" | "rejected" | null }];
  });
  if (!changes.length) return NextResponse.json({ ok: true });

  // only photos that belong to this event
  const { data: valid } = await db.from("photos").select("id").eq("event_id", eventId).in("id", changes.map((c) => c.photoId));
  const validIds = new Set((valid ?? []).map((v) => v.id));
  const todo = changes.filter((c) => validIds.has(c.photoId));

  const { data: current } = await db.from("selections").select("photo_id,status").eq("event_id", eventId);
  const map = new Map<string, string>((current ?? []).map((r) => [r.photo_id, r.status]));
  for (const c of todo) { if (c.status === null) map.delete(c.photoId); else map.set(c.photoId, c.status); }
  const selectedCount = Array.from(map.values()).filter((s) => s === "selected").length;

  if (event.selection_limit && selectedCount > event.selection_limit) {
    const marks: Record<string, string> = {};
    for (const r of current ?? []) marks[r.photo_id] = r.status;
    return err(`You can select only ${event.selection_limit} photos.`, 409, { marks });
  }

  const upserts = todo.filter((c) => c.status !== null).map((c) => ({
    event_id: eventId, photo_id: c.photoId, status: c.status, updated_by: user.id, updated_at: new Date().toISOString(),
  }));
  const removes = todo.filter((c) => c.status === null).map((c) => c.photoId);

  if (upserts.length) {
    const { error } = await db.from("selections").upsert(upserts, { onConflict: "event_id,photo_id" });
    if (error) return err("Could not save. Please try again.", 500);
  }
  if (removes.length) {
    const { error } = await db.from("selections").delete().eq("event_id", eventId).in("photo_id", removes);
    if (error) return err("Could not save. Please try again.", 500);
  }
  return NextResponse.json({ ok: true, selected: selectedCount });
}
