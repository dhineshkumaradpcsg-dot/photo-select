import Link from "next/link";
import { requireAdmin } from "@/lib/admin";

export const dynamic = "force-dynamic";

export default async function Dashboard() {
  const { supabase } = await requireAdmin();
  const { data: events } = await supabase
    .from("events")
    .select("id,title,client_name,status,selection_limit,deadline,photos(count)")
    .order("created_at", { ascending: false });

  return (
    <>
      <div className="flex items-end justify-between">
        <h1 className="text-4xl font-semibold">Events</h1>
        <Link href="/admin/events/new" className="btn-gold">+ New event</Link>
      </div>
      <div className="mt-6 space-y-3">
        {events?.length ? (
          events.map((e) => (
            <Link key={e.id} href={`/admin/events/${e.id}`} className="card block transition hover:ring-gold">
              <div className="flex items-start justify-between gap-3">
                <h2 className="text-2xl font-semibold leading-tight">{e.title}</h2>
                <span className={`badge ${e.status === "submitted" ? "!border-gold !text-gold" : ""}`}>{e.status}</span>
              </div>
              <p className="mt-2 text-sm text-mute">
                {e.client_name ? `${e.client_name} · ` : ""}
                {(e.photos as unknown as { count: number }[])?.[0]?.count ?? 0} photos
                {e.selection_limit ? ` · limit ${e.selection_limit}` : ""}
                {e.deadline ? ` · due ${new Date(e.deadline).toLocaleDateString("en-IN")}` : ""}
              </p>
            </Link>
          ))
        ) : (
          <p className="card text-center text-mute">No events yet. Create your first one.</p>
        )}
      </div>
    </>
  );
}
