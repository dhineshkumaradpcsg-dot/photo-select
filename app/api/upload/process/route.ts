// Step 2 of upload: ONE photo per call. Reads the original from R2, makes preview + thumbnail,
// saves them, then deletes the temporary original.
import { NextResponse } from "next/server";
import { adminOrNull } from "@/lib/api-admin";
import { keys, getBuffer, putBuffer, deleteKeys } from "@/lib/r2";
import { makeVariants } from "@/lib/image-process";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: Request) {
  const admin = await adminOrNull();
  if (!admin) return NextResponse.json({ error: "Not allowed" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const photoId = String(body?.photoId ?? "");
  const { data: photo } = await admin.supabase
    .from("photos")
    .select("id,event_id,original_key,storage_key,status")
    .eq("id", photoId)
    .single();
  if (!photo) return NextResponse.json({ error: "Photo not found" }, { status: 404 });
  if (photo.status === "ready" && photo.storage_key) return NextResponse.json({ ok: true });
  if (!photo.original_key) return NextResponse.json({ error: "Original is missing, upload again" }, { status: 400 });

  try {
    const original = await getBuffer(photo.original_key);
    const { preview, thumb } = await makeVariants(original);
    const previewKey = keys.preview(photo.event_id, photo.id);
    const thumbKey = keys.thumb(photo.event_id, photo.id);
    await putBuffer(previewKey, preview, "image/jpeg");
    await putBuffer(thumbKey, thumb, "image/jpeg");
    await admin.supabase
      .from("photos")
      .update({ status: "ready", storage_key: previewKey, thumb_key: thumbKey, original_key: null })
      .eq("id", photo.id);
    await deleteKeys([photo.original_key]); // free the space; the original is gone after this
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("process failed", photo.id, e);
    // keep the original so Retry can try again
    await admin.supabase.from("photos").update({ status: "failed" }).eq("id", photo.id);
    return NextResponse.json({ error: "Could not process this photo" }, { status: 500 });
  }
}
