import Link from "next/link";
import { createEvent } from "../../actions";

export default function NewEvent() {
  return (
    <>
      <Link href="/admin/dashboard" className="text-sm text-mute underline underline-offset-4">← All events</Link>
      <h1 className="mt-3 text-4xl font-semibold">New event</h1>
      <form action={createEvent} className="card mt-6 space-y-4">
        <label className="label">Event title
          <input name="title" required className="input normal-case tracking-normal" placeholder="Meena & Ravi Wedding" />
        </label>
        <label className="label">Client name
          <input name="client" className="input normal-case tracking-normal" placeholder="Meena" />
        </label>
        <label className="label">Selection limit (photos)
          <input name="limit" type="number" inputMode="numeric" min={1} defaultValue={40} className="input normal-case tracking-normal" />
        </label>
        <label className="label">Deadline
          <input name="deadline" type="date" className="input normal-case tracking-normal" />
        </label>
        <button className="btn-gold w-full">Create event</button>
      </form>
    </>
  );
}
