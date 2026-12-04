"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

type State = "waiting" | "uploading" | "processing" | "ready" | "failed";
type Item = { id: string; file: File; state: State; msg?: string; photoId?: string; uploaded?: boolean };

const ALLOWED = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 30 * 1024 * 1024;
const PARALLEL = 3;

const label: Record<State, string> = {
  waiting: "Waiting", uploading: "Uploading…", processing: "Processing…", ready: "Ready ✓", failed: "Failed",
};

export function Uploader({ eventId }: { eventId: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false);

  const patch = (id: string, p: Partial<Item>) =>
    setItems((list) => list.map((it) => (it.id === id ? { ...it, ...p } : it)));

  // Upload one file: sign -> PUT to R2 -> process. Safe to call again for Retry.
  async function runOne(it: Item) {
    try {
      let photoId = it.photoId;
      if (!it.uploaded) {
        patch(it.id, { state: "uploading", msg: undefined });
        const s = await fetch("/api/upload/sign", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ eventId, name: it.file.name, type: it.file.type, size: it.file.size }),
        });
        const sj = await s.json();
        if (!s.ok) throw new Error(sj.error ?? "Could not start upload");
        photoId = sj.photoId as string;
        patch(it.id, { photoId });
        const put = await fetch(sj.url, { method: "PUT", headers: { "Content-Type": it.file.type }, body: it.file });
        if (!put.ok) throw new Error("Upload to storage failed");
        patch(it.id, { uploaded: true });
      }
      patch(it.id, { state: "processing" });
      const p = await fetch("/api/upload/process", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ photoId }),
      });
      if (!p.ok) throw new Error((await p.json().catch(() => ({}))).error ?? "Processing failed");
      patch(it.id, { state: "ready" });
    } catch (e) {
      patch(it.id, { state: "failed", msg: e instanceof Error ? e.message : "Failed" });
    }
  }

  // Runs the list with 3 workers at a time
  async function runQueue(list: Item[]) {
    setBusy(true);
    let next = 0;
    const worker = async () => {
      while (next < list.length) {
        const it = list[next++];
        await runOne(it);
      }
    };
    await Promise.all(Array.from({ length: Math.min(PARALLEL, list.length) }, worker));
    setBusy(false);
    router.refresh();
  }

  function onPick(files: FileList | null) {
    if (!files?.length) return;
    const fresh: Item[] = [];
    for (const f of Array.from(files)) {
      const ok = ALLOWED.includes(f.type) && f.size <= MAX_BYTES;
      fresh.push({
        id: crypto.randomUUID(), file: f, state: ok ? "waiting" : "failed",
        msg: ok ? undefined : ALLOWED.includes(f.type) ? "Bigger than 30 MB" : "Only JPG, PNG, WebP",
      });
    }
    setItems((old) => [...fresh, ...old]);
    void runQueue(fresh.filter((i) => i.state === "waiting"));
    if (input.current) input.current.value = "";
  }

  const retryable = items.filter((i) => i.state === "failed" && i.msg !== "Bigger than 30 MB" && i.msg !== "Only JPG, PNG, WebP");
  const done = items.filter((i) => i.state === "ready").length;

  return (
    <div>
      <p className="rounded-xl bg-sand/50 p-3 text-xs text-mute">
        ⚠ Originals are <b>deleted</b> after compression (to save free storage). Keep your own copy of the original photos.
      </p>
      <input ref={input} type="file" multiple accept="image/jpeg,image/png,image/webp" className="hidden"
        onChange={(e) => onPick(e.target.files)} />
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button className="btn-gold" disabled={busy} onClick={() => input.current?.click()}>
          {busy ? "Uploading…" : "Upload photos"}
        </button>
        {retryable.length > 0 && !busy && (
          <button className="btn-ghost" onClick={() => runQueue(retryable)}>Retry failed ({retryable.length})</button>
        )}
        {items.length > 0 && <span className="text-sm text-mute">{done} / {items.length} done</span>}
      </div>
      {busy && <p className="mt-2 text-xs text-mute">Keep this page open until it finishes.</p>}
      {items.length > 0 && (
        <ul className="mt-3 max-h-64 space-y-1 overflow-y-auto text-sm">
          {items.map((it) => (
            <li key={it.id} className="flex items-center justify-between gap-3">
              <span className="truncate">{it.file.name}</span>
              <span className={it.state === "failed" ? "shrink-0 text-red-700" : it.state === "ready" ? "shrink-0 text-gold" : "shrink-0 text-mute"}>
                {it.state === "failed" && it.msg ? it.msg : label[it.state]}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// Photos already saved in the database, with real thumbnails and a Retry for failed ones.
export type GridPhoto = { id: string; name: string; status: string; url: string | null };

export function PhotoGrid({ photos }: { photos: GridPhoto[] }) {
  const router = useRouter();
  const [working, setWorking] = useState<string | null>(null);

  async function retry(id: string) {
    setWorking(id);
    await fetch("/api/upload/process", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ photoId: id }),
    });
    setWorking(null);
    router.refresh();
  }

  if (!photos.length) return <p className="mt-3 text-sm text-mute">No photos uploaded yet.</p>;
  return (
    <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4">
      {photos.map((p) => (
        <figure key={p.id}>
          <div className="relative aspect-square overflow-hidden rounded-xl bg-sand">
            {p.url && p.status === "ready" ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.url} alt={p.name} loading="lazy" className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-1 p-1 text-center text-[11px] text-mute">
                {p.status === "failed" ? "Failed" : "Processing…"}
                <button className="rounded-full bg-ink px-3 py-1 text-[11px] text-ivory" disabled={working === p.id} onClick={() => retry(p.id)}>
                  {working === p.id ? "…" : "Retry"}
                </button>
              </div>
            )}
          </div>
          <figcaption className="mt-1 break-all text-center text-[10px] text-mute">{p.name}</figcaption>
        </figure>
      ))}
    </div>
  );
}
