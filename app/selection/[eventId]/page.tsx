// Client gallery shell. Header, counter and deadline are live. Photo grid arrives with Part B and Milestone 3.
import { requireClientEvent } from "@/lib/client-access";
import { strings as t } from "@/lib/strings";

export const dynamic = "force-dynamic";

export default async function Gallery({ params }: { params: { eventId: string } }) {
  const { db, user, event } = await requireClientEvent(params.eventId);

  const [{ count: total }, { count: picked }] = await Promise.all([
    db.from("photos").select("id", { count: "exact", head: true }).eq("event_id", event.id).eq("status", "ready"),
    db.from("selections").select("id", { count: "exact", head: true }).eq("event_id", event.id).eq("status", "selected"),
  ]);
  const limit = event.selection_limit as number | null;
  const daysLeft = event.deadline ? Math.ceil((new Date(event.deadline).getTime() - Date.now()) / 86_400_000) : null;
  const pct = limit ? Math.min(100, ((picked ?? 0) / limit) * 100) : 0;

  return (
    <main className="min-h-screen">
      <header className="sticky top-0 z-10 bg-ink px-5 py-4 text-ivory">
        <div className="mx-auto flex max-w-3xl items-center justify-between">
          <div>
            <p className="text-[10px] uppercase tracking-[.3em] text-gold">{t.studio}</p>
            <h1 className="font-serif text-2xl font-semibold leading-tight">{event.title}</h1>
          </div>
          <div className="text-right text-sm">
            <b className="font-serif text-2xl text-gold">{picked ?? 0}</b>
            <span className="text-ivory/60">{limit ? ` / ${limit}` : ""} selected</span>
            {daysLeft !== null && (
              <p className="text-xs text-ivory/60">{daysLeft > 0 ? `${daysLeft} days left` : "Deadline reached"}</p>
            )}
          </div>
        </div>
        {limit ? (
          <div className="mx-auto mt-3 h-1 max-w-3xl overflow-hidden rounded-full bg-ivory/15">
            <div className="h-full bg-gold transition-all" style={{ width: `${pct}%` }} />
          </div>
        ) : null}
      </header>

      <section className="mx-auto max-w-3xl px-5 py-10">
        <p className="text-sm text-mute">Hello {user.user_metadata?.name ?? user.email}</p>
        {event.status === "submitted" && <p className="card mt-4 text-center">{t.locked}</p>}
        {!total ? (
          <div className="card mt-6 py-14 text-center">
            <p className="font-serif text-3xl text-gold">✦</p>
            <p className="mx-auto mt-3 max-w-xs text-mute">{t.preparing}</p>
          </div>
        ) : (
          <p className="card mt-6 text-center text-mute">{total} photos are ready. The photo grid arrives in Milestone 3.</p>
        )}
      </section>
    </main>
  );
}
