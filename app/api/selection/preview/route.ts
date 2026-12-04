// <img src="/api/selection/preview?id=PHOTO_ID"> : checks the client may see this photo,
// then redirects to a short-lived signed link. Add &download=1 for a download (only if the photographer allowed it).
import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { getClientAccess } from "@/lib/client-access";
import { signedGet } from "@/lib/r2";

export const runtime = "nodejs";
const UUID = /^[0-9a-f-]{36}$/i;

export async function GET(req: Request) {
  const url = new URL(req.url);
  const id = url.searchParams.get("id") ?? "";
  if (!UUID.test(id)) return new NextResponse("Bad request", { status: 400 });

  const { data: photo } = await supabaseAdmin()
    .from("photos").select("id,event_id,storage_key,original_name,status").eq("id", id).maybeSingle();
  if (!photo || photo.status !== "ready" || !photo.storage_key) return new NextResponse("Not found", { status: 404 });

  const ctx = await getClientAccess(photo.event_id);
  if (!ctx) return new NextResponse("Not allowed", { status: 403 });

  if (url.searchParams.get("download")) {
    if (ctx.event.download_permission === "off") return new NextResponse("Downloads are off", { status: 403 });
    const name = (photo.original_name ?? "photo").replace(/\.[^.]+$/, "") + ".jpg";
    return NextResponse.redirect(await signedGet(photo.storage_key, 300, name), 302);
  }
  const res = NextResponse.redirect(await signedGet(photo.storage_key, 3600), 302);
  res.headers.set("Cache-Control", "private, max-age=600");
  return res;
}
