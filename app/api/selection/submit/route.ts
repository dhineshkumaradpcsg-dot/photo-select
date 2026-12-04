// Client presses Submit: the event becomes "submitted" and is locked.
import { NextResponse } from "next/server";
import { getClientAccess, lockReason } from "@/lib/client-access";

export const runtime = "nodejs";
const UUID = /^[0-9a-f-]{36}$/i;

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const eventId = String(body?.eventId ?? "");
  if (!UUID.test(eventId)) return NextResponse.json({ error: "Bad request" }, { status: 400 });

  const ctx = await getClientAccess(eventId);
  if (!ctx) return NextResponse.json({ error: "Please sign in and enter your code again." }, { status: 401 });
  const { db, user, event } = ctx;

  const locked = lockReason(event);
  if (locked) return NextResponse.json({ error: locked }, { status: 423 });

  const { count } = await db.from("selections").select("id", { count: "exact", head: true }).eq("event_id", eventId).eq("status", "selected");
  if (!count) return NextResponse.json({ error: "Select at least one photo before submitting." }, { status: 400 });

  const { error } = await db.from("events").update({ status: "submitted" }).eq("id", eventId).eq("status", "open");
  if (error) return NextResponse.json({ error: "Could not submit. Please try again." }, { status: 500 });
  await db.from("audit_log").insert({ actor: `client:${user.id}`, action: "selection_submitted", event_id: eventId });
  return NextResponse.json({ ok: true, selected: count });
}
