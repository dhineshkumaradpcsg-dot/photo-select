// Step 1 of upload: make a photo row and give the browser a one-time upload URL for R2.
import { NextResponse } from "next/server";
import { adminOrNull } from "@/lib/api-admin";
import { keys, signedPut } from "@/lib/r2";

export const runtime = "nodejs";

const ALLOWED = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 30 * 1024 * 1024; // 30 MB per original
const UUID = /^[0-9a-f-]{36}$/i;

export async function POST(req: Request) {
  const admin = await adminOrNull();
  if (!admin) return NextResponse.json({ error: "Not allowed" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const eventId = String(body?.eventId ?? "");
  const name = String(body?.name ?? "").slice(0, 200);
  const type = String(body?.type ?? "");
  const size = Number(body?.size ?? 0);

  if (!UUID.test(eventId) || !name) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  if (!ALLOWED.includes(type)) return NextResponse.json({ error: "Only JPG, PNG or WebP files are supported" }, { status: 400 });
  if (!size || size > MAX_BYTES) return NextResponse.json({ error: "File is bigger than 30 MB" }, { status: 400 });

  const { data: photo, error } = await admin.supabase
    .from("photos")
    .insert({ event_id: eventId, original_name: name, status: "processing" })
    .select("id")
    .single();
  if (error || !photo) return NextResponse.json({ error: error?.message ?? "Could not save photo" }, { status: 500 });

  const originalKey = keys.original(eventId, photo.id);
  await admin.supabase.from("photos").update({ original_key: originalKey }).eq("id", photo.id);
  const url = await signedPut(originalKey, type);
  return NextResponse.json({ photoId: photo.id, url });
}
