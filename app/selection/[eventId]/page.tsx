// Client gallery page (server part): checks access, loads photos + saved picks, hands them to the client component.
import { requireClientEvent, lockReason } from "@/lib/client-access";
import { signedGet } from "@/lib/r2";
import { strings as t } from "@/lib/strings";
import { GalleryClient } from "./gallery-client";

export const dynamic = "force-dynamic";

export default async function Gallery({ params }: { params: { eventId: string } }) {
  const { db, event } = await requireClientEvent(params.eventId);

  const [{ data: photos }, { data: saved }] = await Promise.all([
    db.from("photos").select("id,thumb_key").eq("event_id", event.id).eq("status", "ready").order("original_name").limit(2000),
    db.from("selections").select("photo_id,status").eq("event_id", event.id),
  ]);

  // thumbnails: signed links valid for 6 hours. Big previews are loaded on demand by /api/selection/preview
  const list = await Promise.all(
    (photos ?? []).filter((p) => p.thumb_key).map(async (p) => ({ id: p.id as string, thumb: await signedGet(p.thumb_key as string, 6 * 3600) }))
  );
  const marks: Record<string, "selected" | "rejected"> = {};
  for (const r of saved ?? []) if (r.status === "selected" || r.status === "rejected") marks[r.photo_id] = r.status;

  const daysLeft = event.deadline ? Math.ceil((new Date(event.deadline).getTime() - Date.now()) / 86_400_000) : null;

  return (
    <GalleryClient
      eventId={event.id}
      studio={t.studio}
      title={event.title}
      photos={list}
      initialMarks={marks}
      limit={event.selection_limit}
      lockedReason={lockReason(event)}
      daysLeft={daysLeft}
      canDownload={event.download_permission !== "off"}
      preparing={t.preparing}
    />
  );
}
