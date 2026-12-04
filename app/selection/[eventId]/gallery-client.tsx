"use client";
// Client gallery: grid, full-screen viewer (swipe right = select, swipe left = reject),
// filters, counter, auto-save and Submit.
import { useCallback, useEffect, useRef, useState } from "react";

type Mark = "selected" | "rejected";
type Marks = Record<string, Mark>;
type Photo = { id: string; thumb: string };
type Filter = "all" | "selected" | "rejected" | "unseen";
type SaveState = "saved" | "dirty" | "saving" | "error";

const previewUrl = (id: string) => `/api/selection/preview?id=${id}`;

export function GalleryClient(props: {
  eventId: string; studio: string; title: string; photos: Photo[]; initialMarks: Marks;
  limit: number | null; lockedReason: string | null; daysLeft: number | null; canDownload: boolean; preparing: string;
}) {
  const { eventId, photos, limit } = props;
  const byId = useRef(new Map(photos.map((p) => [p.id, p]))).current;

  const [marks, setMarks] = useState<Marks>(props.initialMarks);
  const marksRef = useRef<Marks>(props.initialMarks);
  const [lockedReason, setLockedReason] = useState<string | null>(props.lockedReason);
  const locked = lockedReason !== null;
  const [filter, setFilter] = useState<Filter>("all");
  const [viewer, setViewer] = useState<{ ids: string[]; index: number } | null>(null);
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [toast, setToast] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const pending = useRef<Record<string, Mark | null>>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const selectedCount = Object.values(marks).filter((m) => m === "selected").length;
  const rejectedCount = Object.values(marks).filter((m) => m === "rejected").length;
  const unseenCount = photos.length - selectedCount - rejectedCount;
  const pct = limit ? Math.min(100, (selectedCount / limit) * 100) : 0;

  const say = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 3500);
  }, []);

  // Sends all waiting changes to the server
  const flush = useCallback(async () => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    const changes = pending.current;
    const entries = Object.entries(changes);
    if (!entries.length) return true;
    pending.current = {};
    setSaveState("saving");
    try {
      const res = await fetch("/api/selection/save", {
        method: "POST", keepalive: true, headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ eventId, changes: entries.map(([photoId, status]) => ({ photoId, status })) }),
      });
      if (res.ok) {
        setSaveState(Object.keys(pending.current).length ? "dirty" : "saved");
        return true;
      }
      const j = await res.json().catch(() => ({}));
      if (j.marks) { marksRef.current = j.marks; setMarks(j.marks); }   // server says no: go back to what is saved
      if (res.status === 423) setLockedReason(j.error ?? "This gallery is locked.");
      say(j.error ?? "Could not save. Please try again.");
      setSaveState(res.status === 409 || res.status === 423 ? "saved" : "error");
      if (res.status >= 500 || res.status === 401) pending.current = { ...changes, ...pending.current };
      return false;
    } catch {
      pending.current = { ...changes, ...pending.current };   // no network: keep them and try again
      setSaveState("error");
      return false;
    }
  }, [eventId, say]);

  // Marks one photo. Returns false if the limit blocks it.
  const setMark = useCallback((id: string, mark: Mark | null): boolean => {
    if (locked) return false;
    const cur = marksRef.current;
    if (mark === "selected" && cur[id] !== "selected" && limit) {
      const n = Object.values(cur).filter((m) => m === "selected").length;
      if (n >= limit) { say(`You have already selected ${limit} photos. Un-select one first.`); return false; }
    }
    const next = { ...cur };
    if (mark) next[id] = mark; else delete next[id];
    marksRef.current = next;
    setMarks(next);
    pending.current[id] = mark;
    setSaveState("dirty");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { void flush(); }, 900);   // auto-save shortly after the last tap
    return true;
  }, [limit, locked, flush, say]);

  // save when the page is hidden or closed
  useEffect(() => {
    const onHide = () => { if (document.visibilityState === "hidden") void flush(); };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, [flush]);

  const visible = photos.filter((p) => {
    const m = marks[p.id];
    return filter === "all" ? true : filter === "unseen" ? !m : m === filter;
  });

  async function submit() {
    setSubmitting(true);
    const saved = await flush();
    if (!saved) { setSubmitting(false); setConfirming(false); return; }
    const res = await fetch("/api/selection/submit", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ eventId }),
    });
    const j = await res.json().catch(() => ({}));
    setSubmitting(false);
    setConfirming(false);
    if (res.ok) { setLockedReason("This gallery is locked. Your selection has been submitted."); setViewer(null); say("Submitted. Thank you!"); }
    else say(j.error ?? "Could not submit. Please try again.");
  }

  const tabs: { key: Filter; label: string; n: number }[] = [
    { key: "all", label: "All", n: photos.length },
    { key: "selected", label: "Selected", n: selectedCount },
    { key: "rejected", label: "Rejected", n: rejectedCount },
    { key: "unseen", label: "Unseen", n: unseenCount },
  ];

  return (
    <main className="min-h-screen pb-28">
      <header className="sticky top-0 z-10 bg-ink px-5 py-4 text-ivory">
        <div className="mx-auto flex max-w-4xl items-center justify-between">
          <div>
            <p className="text-[10px] uppercase tracking-[.3em] text-gold">{props.studio}</p>
            <h1 className="font-serif text-2xl font-semibold leading-tight">{props.title}</h1>
          </div>
          <div className="text-right text-sm">
            <b className="font-serif text-2xl text-gold">{selectedCount}</b>
            <span className="text-ivory/60">{limit ? ` / ${limit}` : ""} selected</span>
            {props.daysLeft !== null && (
              <p className="text-xs text-ivory/60">{props.daysLeft > 0 ? `${props.daysLeft} days left` : "Deadline reached"}</p>
            )}
          </div>
        </div>
        {limit ? (
          <div className="mx-auto mt-3 h-1 max-w-4xl overflow-hidden rounded-full bg-ivory/15">
            <div className="h-full bg-gold transition-all" style={{ width: `${pct}%` }} />
          </div>
        ) : null}
      </header>

      <section className="mx-auto max-w-4xl px-4 pt-5">
        {lockedReason && <p className="card mb-4 text-center text-sm">{lockedReason}</p>}

        {!photos.length ? (
          <div className="card mt-6 py-14 text-center">
            <p className="font-serif text-3xl text-gold">✦</p>
            <p className="mx-auto mt-3 max-w-xs text-mute">{props.preparing}</p>
          </div>
        ) : (
          <>
            {!locked && (
              <p className="mb-3 text-center text-xs text-mute">
                Tap a photo to open it. Swipe right ♥ to select, swipe left ✕ to reject.
              </p>
            )}
            <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
              {tabs.map((tab) => (
                <button key={tab.key} onClick={() => setFilter(tab.key)}
                  className={`shrink-0 rounded-full border px-4 py-2 text-sm ${filter === tab.key ? "border-ink bg-ink text-ivory" : "border-sand bg-white/70 text-ink"}`}>
                  {tab.label} <span className="opacity-60">{tab.n}</span>
                </button>
              ))}
            </div>

            {!visible.length ? (
              <p className="py-16 text-center text-sm text-mute">No photos here yet.</p>
            ) : (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
                {visible.map((p, i) => {
                  const m = marks[p.id];
                  return (
                    <div key={p.id} className="relative aspect-square overflow-hidden rounded-xl bg-sand">
                      <button className="absolute inset-0" aria-label="Open photo"
                        onClick={() => setViewer({ ids: visible.map((v) => v.id), index: i })}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={p.thumb} alt="" loading="lazy" draggable={false}
                          className={`h-full w-full object-cover transition ${m === "rejected" ? "opacity-30" : ""}`} />
                      </button>
                      {m === "selected" && <span className="pointer-events-none absolute inset-0 rounded-xl ring-2 ring-inset ring-gold" />}
                      {m === "rejected" && <span className="pointer-events-none absolute left-2 top-2 text-lg text-ink/70">✕</span>}
                      <button aria-label={m === "selected" ? "Remove from selection" : "Select"} disabled={locked}
                        onClick={() => setMark(p.id, m === "selected" ? null : "selected")}
                        className={`absolute right-2 top-2 flex h-9 w-9 items-center justify-center rounded-full text-lg shadow ${m === "selected" ? "bg-gold text-ink" : "bg-white/85 text-ink/60"}`}>
                        ♥
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </section>

      {photos.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-sand bg-ivory/95 px-4 py-3 backdrop-blur">
          <div className="mx-auto flex max-w-4xl items-center justify-between gap-3">
            <div className="text-xs text-mute">
              {saveState === "saved" && "All changes saved ✓"}
              {saveState === "dirty" && "Saving soon…"}
              {saveState === "saving" && "Saving…"}
              {saveState === "error" && <span className="text-red-700">Not saved. Check internet.</span>}
            </div>
            <div className="flex gap-2">
              <button className="btn-ghost min-h-[44px] px-4" disabled={locked || saveState === "saved" || saveState === "saving"} onClick={() => void flush()}>
                Save selection
              </button>
              <button className="btn-gold min-h-[44px] px-5" disabled={locked || !selectedCount} onClick={() => setConfirming(true)}>
                Submit
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed inset-x-4 bottom-24 z-50 mx-auto max-w-sm rounded-xl bg-ink px-4 py-3 text-center text-sm text-ivory shadow-lg">{toast}</div>
      )}

      {confirming && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/50 p-4 sm:items-center">
          <div className="card w-full max-w-sm text-center">
            <h2 className="text-3xl font-semibold">Submit your selection?</h2>
            <p className="mt-2 text-sm text-mute">
              You selected <b>{selectedCount}</b>{limit ? ` of ${limit}` : ""} photos. After you submit, you cannot change them.
            </p>
            <div className="mt-5 flex gap-2">
              <button className="btn-ghost flex-1" disabled={submitting} onClick={() => setConfirming(false)}>Go back</button>
              <button className="btn-gold flex-1" disabled={submitting} onClick={() => void submit()}>{submitting ? "Submitting…" : "Yes, submit"}</button>
            </div>
          </div>
        </div>
      )}

      {viewer && (
        <Viewer
          key="viewer" ids={viewer.ids} start={viewer.index} byId={byId} marks={marks}
          locked={locked} canDownload={props.canDownload}
          onMark={setMark} onClose={() => setViewer(null)} toast={toast}
        />
      )}
    </main>
  );
}

function Viewer(props: {
  ids: string[]; start: number; byId: Map<string, Photo>; marks: Marks; locked: boolean; canDownload: boolean;
  onMark: (id: string, m: Mark | null) => boolean; onClose: () => void; toast: string;
}) {
  const { ids, marks, locked, onMark, onClose } = props;
  const [index, setIndex] = useState(props.start);
  const [dx, setDx] = useState(0);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const id = ids[index];
  const last = ids.length - 1;
  const mark = marks[id];

  const go = useCallback((d: number) => setIndex((i) => Math.max(0, Math.min(last, i + d))), [last]);

  // tap on ♥ / ✕ buttons or keys: tapping the same one again removes it. Setting something moves to the next photo.
  const decide = (m: Mark, toggle: boolean) => {
    if (locked) return;
    if (toggle && mark === m) { onMark(id, null); return; }
    const here = index;
    if (onMark(id, m) && here < last) setTimeout(() => setIndex((i) => (i === here ? i + 1 : i)), 220);
  };

  // load the neighbours early so swiping feels instant
  useEffect(() => {
    for (const n of [index + 1, index - 1]) if (ids[n]) { const im = new Image(); im.src = previewUrl(ids[n]); }
  }, [index, ids]);

  // lock page scroll while the viewer is open
  useEffect(() => {
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = old; };
  }, []);

  // keyboard (desktop)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
      else if (e.key === "Enter" || e.key === " " || e.key.toLowerCase() === "h") { e.preventDefault(); decide("selected", true); }
      else if (e.key.toLowerCase() === "x") decide("rejected", true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function onTouchEnd() {
    const moved = dx;
    setDx(0);
    touch.current = null;
    if (Math.abs(moved) < 80) return;
    if (locked) { go(moved < 0 ? 1 : -1); return; }
    decide(moved > 0 ? "selected" : "rejected", false);
  }

  return (
    <div className="fixed inset-0 z-30 flex flex-col bg-black text-white">
      <div className="flex items-center justify-between px-4 py-3 text-sm">
        <button className="px-2 py-1" onClick={onClose}>✕ Close</button>
        <span className="text-white/70">{index + 1} / {ids.length}</span>
        {props.canDownload ? (
          <a className="px-2 py-1" href={`${previewUrl(id)}&download=1`}>⬇ Download</a>
        ) : <span className="w-20" />}
      </div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden"
        onTouchStart={(e) => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }}
        onTouchMove={(e) => {
          if (!touch.current) return;
          const mx = e.touches[0].clientX - touch.current.x;
          const my = e.touches[0].clientY - touch.current.y;
          setDx(Math.abs(mx) > Math.abs(my) * 1.3 ? mx : 0);
        }}
        onTouchEnd={onTouchEnd}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img key={id} src={previewUrl(id)} alt="" draggable={false}
          className="max-h-full max-w-full select-none object-contain"
          style={{ transform: `translateX(${dx}px) rotate(${dx / 40}deg)`, transition: dx === 0 ? "transform .2s" : "none" }} />
        {!locked && dx > 40 && <span className="absolute left-5 top-5 rounded-full border-2 border-gold px-4 py-1 text-lg font-semibold text-gold">♥ SELECT</span>}
        {!locked && dx < -40 && <span className="absolute right-5 top-5 rounded-full border-2 border-white/70 px-4 py-1 text-lg font-semibold text-white/80">✕ REJECT</span>}
        {mark === "selected" && <span className="pointer-events-none absolute left-4 bottom-4 rounded-full bg-gold px-3 py-1 text-sm font-medium text-ink">♥ Selected</span>}
        {mark === "rejected" && <span className="pointer-events-none absolute left-4 bottom-4 rounded-full bg-white/20 px-3 py-1 text-sm">✕ Rejected</span>}
        <button aria-label="Previous" disabled={index === 0} onClick={() => go(-1)}
          className="absolute left-2 top-1/2 hidden h-11 w-11 -translate-y-1/2 rounded-full bg-white/10 text-xl disabled:opacity-20 sm:block">‹</button>
        <button aria-label="Next" disabled={index === last} onClick={() => go(1)}
          className="absolute right-2 top-1/2 hidden h-11 w-11 -translate-y-1/2 rounded-full bg-white/10 text-xl disabled:opacity-20 sm:block">›</button>
        {props.toast && (
          <div className="absolute inset-x-4 top-3 mx-auto max-w-sm rounded-xl bg-white px-4 py-3 text-center text-sm text-black shadow-lg">{props.toast}</div>
        )}
      </div>

      <div className="flex items-center justify-center gap-10 px-4 pb-6 pt-3">
        <button aria-label="Reject" disabled={locked} onClick={() => decide("rejected", true)}
          className={`flex h-16 w-16 items-center justify-center rounded-full border text-2xl disabled:opacity-30 ${mark === "rejected" ? "border-white bg-white text-black" : "border-white/40"}`}>✕</button>
        <button aria-label="Select" disabled={locked} onClick={() => decide("selected", true)}
          className={`flex h-16 w-16 items-center justify-center rounded-full border text-2xl disabled:opacity-30 ${mark === "selected" ? "border-gold bg-gold text-black" : "border-gold text-gold"}`}>♥</button>
      </div>
      <p className="pb-3 text-center text-[11px] text-white/40">
        {locked ? "Swipe to browse" : "Swipe right ♥ select · left ✕ reject · or use the buttons"}
      </p>
    </div>
  );
}
