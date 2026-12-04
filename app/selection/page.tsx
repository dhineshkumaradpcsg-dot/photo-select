// Client index page: step 1 sign in with Google, step 2 enter the code.
import { supabaseServer } from "@/lib/supabase-server";
import { strings as t } from "@/lib/strings";
import { CodeForm, GoogleButton } from "./forms";

export const dynamic = "force-dynamic";

export default async function Selection({ searchParams }: { searchParams: { c?: string } }) {
  const { data: { user } } = await supabaseServer().auth.getUser();
  const prefill = (searchParams.c ?? "").replace(/\D/g, "").slice(0, 8); // link or QR can pre-fill the code
  const next = prefill ? `/selection?c=${prefill}` : "/selection";

  const Step = ({ n, label, on }: { n: number; label: string; on: boolean }) => (
    <div className={`flex items-center gap-2 text-xs uppercase tracking-widest ${on ? "text-gold" : "text-ivory/40"}`}>
      <span className={`flex h-6 w-6 items-center justify-center rounded-full border text-[11px] ${on ? "border-gold" : "border-ivory/30"}`}>{n}</span>
      {label}
    </div>
  );

  return (
    <main className="min-h-screen">
      <section
        className="bg-ink px-6 pb-20 pt-12 text-center text-ivory"
        style={{ backgroundImage: "radial-gradient(ellipse at 50% 0%, rgba(184,149,90,.35), transparent 60%)" }}
      >
        <p className="text-[11px] uppercase tracking-[.3em] text-gold">{t.studio}</p>
        <h1 className="mt-5 text-5xl font-semibold">{t.welcome}</h1>
        <p className="mx-auto mt-4 max-w-xs text-ivory/70">{t.welcomeSub}</p>
        <div className="mt-7 flex justify-center gap-6">
          <Step n={1} label={t.step1} on={!user} />
          <Step n={2} label={t.step2} on={!!user} />
        </div>
      </section>

      <section className="mx-auto -mt-10 max-w-sm px-5 pb-16">
        <div className="card">
          {user ? (
            <>
              <h2 className="text-3xl font-semibold">{t.codeTitle}</h2>
              <p className="mt-1 text-sm text-mute">{t.codeHelp}</p>
              <p className="mt-1 text-xs text-mute">Signed in as {user.email}</p>
              <CodeForm initialCode={prefill} />
            </>
          ) : (
            <>
              <h2 className="text-3xl font-semibold">{t.signInTitle}</h2>
              <p className="mb-5 mt-1 text-sm text-mute">{t.signInHelp}</p>
              <GoogleButton next={next} />
            </>
          )}
        </div>
      </section>
    </main>
  );
}
