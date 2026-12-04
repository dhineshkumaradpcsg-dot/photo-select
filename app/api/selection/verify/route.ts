// Client enters the event code here. Checks sign-in, brute-force limits, then records access.
import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase-server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { hashCode } from "@/lib/code";

// Best-effort per-IP limit (memory resets on cold starts). The per-user limit below is stored in the database.
const hits = new Map<string, number[]>();
function tooMany(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 10 * 60_000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > 20;
}
const err = (message: string, status: number) => NextResponse.json({ error: message }, { status });

export async function POST(req: Request) {
  const { data: { user } } = await supabaseServer().auth.getUser();
  if (!user) return err("Please sign in first.", 401);

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (tooMany(ip)) return err("Too many tries. Please wait a few minutes.", 429);

  const body = await req.json().catch(() => ({}));
  const code = String(body.code ?? "").replace(/\s/g, "");
  if (!/^\d{6,8}$/.test(code)) return err("Enter the 6 or 8 digit code.", 400);

  const db = supabaseAdmin();
  const actor = `client:${user.id}`;
  const since = new Date(Date.now() - 15 * 60_000).toISOString();
  const { count } = await db.from("audit_log").select("id", { count: "exact", head: true })
    .eq("actor", actor).eq("action", "code_failed").gte("created_at", since);
  if ((count ?? 0) >= 5) return err("Too many wrong tries. Please wait 15 minutes.", 429);

  const bad = async () => {
    await db.from("audit_log").insert({ actor, action: "code_failed" });
    return err("That code doesn’t match. Please check and try again.", 403);
  };

  const { data: link } = await db.from("gallery_links")
    .select("id,event_id,expires_at,locked_until").eq("code_hash", hashCode(code)).eq("revoked", false).maybeSingle();
  if (!link) return bad();
  if (link.expires_at && new Date(link.expires_at) < new Date()) return bad();
  if (link.locked_until && new Date(link.locked_until) > new Date()) return err("Please wait a few minutes and try again.", 429);

  const { data: event } = await db.from("events").select("id,status").eq("id", link.event_id).single();
  if (!event || !["open", "submitted"].includes(event.status)) return bad();

  await db.from("gallery_access").upsert(
    { event_id: event.id, user_id: user.id, email: user.email },
    { onConflict: "event_id,user_id" }
  );
  await db.from("audit_log").insert({ actor, action: "code_ok", event_id: event.id });
  return NextResponse.json({ eventId: event.id });
}
