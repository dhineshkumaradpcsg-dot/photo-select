// Download the final selection as CSV or plain text (admin only).
import { requireAdmin } from "@/lib/admin";

export async function GET(req: Request, { params }: { params: { id: string } }) {
  const { supabase } = await requireAdmin();
  const format = new URL(req.url).searchParams.get("format") === "txt" ? "txt" : "csv";
  const { data } = await supabase
    .from("selections")
    .select("note,photos(original_name)")
    .eq("event_id", params.id)
    .eq("status", "selected");

  const rows = (data ?? []).map((r) => {
    const ph = Array.isArray(r.photos) ? r.photos[0] : r.photos;
    return { name: ph?.original_name ?? "", note: (r.note as string | null) ?? "" };
  });
  const esc = (s: string) => `"${s.replace(/"/g, '""')}"`;
  const body = format === "txt"
    ? rows.map((r) => r.name).join("\n")
    : "filename,note\n" + rows.map((r) => `${esc(r.name)},${esc(r.note)}`).join("\n");

  return new Response(body, {
    headers: {
      "Content-Type": format === "txt" ? "text/plain; charset=utf-8" : "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="selection.${format}"`,
    },
  });
}
