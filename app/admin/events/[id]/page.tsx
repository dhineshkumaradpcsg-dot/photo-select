import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin";
import { revokeLink, reopenEvent } from "@/app/admin/actions";
import { CodePanel, DeleteButton } from "./client";
import { Uploader, PhotoGrid, type GridPhoto } from "./uploader";
import { SelectedGrid, type PickItem } from "./selected-grid";
import { signedGet, usageBytes } from "@/lib/r2";

export const dynamic = "force-dynamic";

export default async function EventPage({ params }: { params: { id: string } }) {
  const { supabase } = await requireAdmin();
  const { data: event } = await supabase.from("events").select("*").eq("id", params.id).single();
  if (!event) notFound();

  const [{ data: link }, { count: photoCount }, { data: picks }, { data: access }] = await Promise.all([
    supabase.from("gallery_links").select("code_hint,created_at").eq("event_id", event.id).eq("revoked", false)
      .order("created_at", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("photos").select("id", { count: "exact", head: true }).eq("event_id", event.id).eq("status", "ready"),
    supabase.from("selections").select("note,photos(id,original_name,thumb_key,storage_key)").eq("event_id", event.id).eq("status", "selected"),
    supabase.from("gallery_access").select("email").eq("event_id", event.id),
  ]);

  // Photos for the admin grid (first 300) + real thumbnails via short-lived signed URLs
  const { data: photoRows } = await supabase
    .from("photos").select("id,original_name,status,thumb_key")
    .eq("event_id", event.id).order("original_name").limit(300);
  const gridPhotos: GridPhoto[] = await Promise.all(
    (photoRows ?? []).map(async (p) => ({
      id: p.id, name: p.original_name ?? "photo", status: p.status,
      url: p.thumb_key ? await signedGet(p.thumb_key).catch(() => null) : null,
    }))
  );
  // Storage meter (if R2 is not reachable the page still works)
  let eventBytes: number | null = null, totalBytes: number | null = null;
  try {
    eventBytes = await usageBytes([`previews/${event.id}/`, `thumbs/${event.id}/`]);
    totalBytes = await usageBytes(["previews/", "thumbs/"]);
  } catch { /* ignore */ }
  const mb = (b: number) => (b / 1024 / 1024).toFixed(1);

  // selected photos with real thumbnails + big preview links (signed, valid 1 hour)
  const names: PickItem[] = await Promise.all((picks ?? []).map(async (p) => {
    const ph = Array.isArray(p.photos) ? p.photos[0] : p.photos;
    return {
      id: ph?.id ?? String(Math.random()),
      name: ph?.original_name ?? "unknown",
      note: p.note as string | null,
      thumb: ph?.thumb_key ? await signedGet(ph.thumb_key).catch(() => null) : null,
      preview: ph?.storage_key ? await signedGet(ph.storage_key).catch(() => null) : null,
    };
  }));
  names.sort((a, b) => a.name.localeCompare(b.name));
  const state = event.status === "submitted" ? "Submitted by client" : names.length ? "In progress" : "Not started";

  return (
    <>
      <Link href="/admin/dashboard" className="text-sm text-mute underline underline-offset-4">← All events</Link>
      <div className="mt-3 flex items-start justify-between gap-3">
        <h1 className="text-4xl font-semibold leading-tight">{event.title}</h1>
        <span className="badge">{event.status}</span>
      </div>
      <p className="mt-1 text-sm text-mute">
        {event.client_name ?? "No client name"} · {photoCount ?? 0} photos
        {event.selection_limit ? ` · limit ${event.selection_limit}` : ""}
        {event.deadline ? ` · due ${new Date(event.deadline).toLocaleDateString("en-IN")}` : ""}
      </p>

      <section className="card mt-6">
        <h2 className="text-2xl font-semibold">Client access</h2>
        <p className="text-sm text-mute">Clients sign in with Google, then enter this code.</p>
        <CodePanel eventId={event.id} hint={link?.code_hint ?? null} client={event.client_name} />
        {link && (
          <form action={revokeLink} className="mt-3">
            <input type="hidden" name="eventId" value={event.id} />
            <button className="text-sm text-mute underline underline-offset-4">Revoke access</button>
          </form>
        )}
        <p className="mt-4 text-sm text-mute">
          Opened by: {access?.length ? access.map((a) => a.email).join(", ") : "nobody yet"}
        </p>
      </section>

      <section className="card mt-4">
        <h2 className="text-2xl font-semibold">Photos</h2>
        <p className="mb-3 text-sm text-mute">
          {photoCount ?? 0} ready
          {eventBytes !== null && totalBytes !== null && ` · this event ${mb(eventBytes)} MB · all events ${mb(totalBytes)} MB of 10,240 MB free`}
        </p>
        <Uploader eventId={event.id} />
        <PhotoGrid photos={gridPhotos} />
      </section>

      <section className="card mt-4">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-semibold">Selected photos</h2>
          <span className="text-sm text-mute">{names.length}{event.selection_limit ? ` / ${event.selection_limit}` : ""} · {state}</span>
        </div>
        {names.length ? (
          <>
            <SelectedGrid items={names} />
            <div className="mt-5 flex flex-wrap gap-2">
              <a className="btn" href={`/admin/events/${event.id}/export?format=csv`}>Download CSV</a>
              <a className="btn-ghost" href={`/admin/events/${event.id}/export?format=txt`}>Download filenames</a>
            </div>
            <p className="mt-2 text-xs text-mute">Paste the filenames into Lightroom to find the originals.</p>
          </>
        ) : (
          <p className="mt-3 text-sm text-mute">No selections yet.</p>
        )}
        {event.status === "submitted" && (
          <form action={reopenEvent} className="mt-4">
            <input type="hidden" name="eventId" value={event.id} />
            <button className="btn-ghost w-full">Reopen for client changes</button>
          </form>
        )}
      </section>

      <section className="card mt-4">
        <h2 className="text-2xl font-semibold">Danger zone</h2>
        <p className="mb-3 text-sm text-mute">Deleting an event removes all its data.</p>
        <DeleteButton eventId={event.id} />
      </section>
    </>
  );
}
