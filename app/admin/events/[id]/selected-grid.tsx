"use client";
// Client's selected photos: real thumbnails, tap one to view it big (with prev / next).
import { useEffect, useState } from "react";

export type PickItem = { id: string; name: string; note: string | null; thumb: string | null; preview: string | null };

export function SelectedGrid({ items }: { items: PickItem[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const last = items.length - 1;

  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
      else if (e.key === "ArrowRight") setOpen((i) => (i === null ? i : Math.min(last, i + 1)));
      else if (e.key === "ArrowLeft") setOpen((i) => (i === null ? i : Math.max(0, i - 1)));
    };
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = old; };
  }, [open, last]);

  const cur = open !== null ? items[open] : null;

  return (
    <>
      <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-4">
        {items.map((n, i) => (
          <figure key={n.id}>
            <button type="button" onClick={() => setOpen(i)} aria-label={`View ${n.name}`}
              className="relative block aspect-square w-full overflow-hidden rounded-xl bg-sand ring-2 ring-gold">
              {n.thumb ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={n.thumb} alt={n.name} loading="lazy" className="h-full w-full object-cover" />
              ) : (
                <span className="flex h-full w-full items-center justify-center text-xs text-mute">No preview</span>
              )}
              <span className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-gold text-xs text-ink">♥</span>
            </button>
            <figcaption className="mt-1 break-all text-center text-xs">{n.name}</figcaption>
            {n.note && <p className="text-center text-[11px] italic text-mute">{n.note}</p>}
          </figure>
        ))}
      </div>

      {cur && open !== null && (
        <div className="fixed inset-0 z-40 flex flex-col bg-black text-white">
          <div className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
            <button className="px-2 py-1" onClick={() => setOpen(null)}>✕ Close</button>
            <span className="min-w-0 flex-1 truncate text-center text-white/70">{cur.name} · {open + 1} / {items.length}</span>
            {cur.preview ? <a className="px-2 py-1" href={cur.preview} target="_blank" rel="noopener">Open ↗</a> : <span className="w-14" />}
          </div>
          <div className="relative flex min-h-0 flex-1 items-center justify-center">
            {cur.preview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={cur.id} src={cur.preview} alt={cur.name} className="max-h-full max-w-full object-contain" />
            ) : <p className="text-white/60">Preview not available</p>}
            <button aria-label="Previous" disabled={open === 0} onClick={() => setOpen(open - 1)}
              className="absolute left-2 top-1/2 h-11 w-11 -translate-y-1/2 rounded-full bg-white/15 text-xl disabled:opacity-20">‹</button>
            <button aria-label="Next" disabled={open === last} onClick={() => setOpen(open + 1)}
              className="absolute right-2 top-1/2 h-11 w-11 -translate-y-1/2 rounded-full bg-white/15 text-xl disabled:opacity-20">›</button>
          </div>
          <p className="px-4 py-3 text-center text-sm">{cur.note ? <i className="text-white/70">{cur.note}</i> : <span className="text-white/40">Search this filename in Lightroom</span>}</p>
        </div>
      )}
    </>
  );
}
