"use client";
import { useFormState, useFormStatus } from "react-dom";
import { generateCode, deleteEvent } from "@/app/admin/actions";

function Submit({ label, className }: { label: string; className: string }) {
  const { pending } = useFormStatus();
  return <button className={className} disabled={pending}>{pending ? "Please wait…" : label}</button>;
}

// Shows the NEW code once. After you leave this page only the last 2 digits are known.
export function CodePanel({ eventId, hint, client }: { eventId: string; hint: string | null; client: string | null }) {
  const [state, action] = useFormState<{ code: string } | null, FormData>(generateCode, null);
  const link = typeof window !== "undefined" ? `${location.origin}/selection` : "/selection";
  const msg = state ? `Hi ${client ?? ""}, please choose your album photos here: ${link}\nYour code: ${state.code}` : "";
  return (
    <div>
      <div className="my-4 rounded-xl border border-dashed border-gold/60 py-5 text-center font-serif text-4xl tracking-[.3em]">
        {state ? state.code : hint ? `••••${hint}` : "——"}
      </div>
      {state && (
        <div className="mb-3 flex flex-wrap gap-2">
          <button type="button" className="btn" onClick={() => navigator.clipboard.writeText(msg)}>Copy message</button>
          <a className="btn-ghost" target="_blank" rel="noopener" href={`https://wa.me/?text=${encodeURIComponent(msg)}`}>WhatsApp</a>
        </div>
      )}
      <form action={action} className="flex flex-wrap items-center gap-2">
        <input type="hidden" name="eventId" value={eventId} />
        <select name="digits" className="input mt-0 w-auto" defaultValue="6">
          <option value="6">6 digits</option>
          <option value="8">8 digits (safer)</option>
        </select>
        <Submit label={hint ? "New code" : "Create code"} className="btn-gold" />
      </form>
      {state && <p className="mt-2 text-xs text-mute">Copy it now. For safety it is not shown again.</p>}
    </div>
  );
}

export function DeleteButton({ eventId }: { eventId: string }) {
  return (
    <form action={deleteEvent} onSubmit={(e) => { if (!confirm("Delete this event and all its data?")) e.preventDefault(); }}>
      <input type="hidden" name="eventId" value={eventId} />
      <button className="btn-danger w-full">Delete event</button>
    </form>
  );
}
