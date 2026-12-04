import Link from "next/link";

// All text lives here so Tamil can be added later.
const text = {
  studio: "Your Studio Name",
  title: "Your story, in your favourite frames.",
  tagline: "Choose the photos for your wedding album, privately, from your phone.",
  button: "Select my photos",
  admin: "Photographer login",
  stepsTitle: "How it works",
  steps: [
    ["Sign in", "Use your Google account. No app to install."],
    ["Enter your code", "Your photographer shares a private code with you."],
    ["Pick your favourites", "Tap or swipe through the gallery, then submit."],
  ],
};

export default function Home() {
  return (
    <main className="min-h-screen">
      <section
        className="relative overflow-hidden bg-ink px-6 pb-16 pt-14 text-center text-ivory"
        style={{ backgroundImage: "radial-gradient(ellipse at 50% 0%, rgba(184,149,90,.35), transparent 60%)" }}
      >
        <p className="text-[11px] uppercase tracking-[.3em] text-gold">{text.studio}</p>
        <h1 className="mx-auto mt-6 max-w-md text-5xl font-semibold leading-[1.05]">{text.title}</h1>
        <p className="mx-auto mt-5 max-w-sm text-ivory/70">{text.tagline}</p>
        <Link href="/selection" className="btn-gold mt-8 w-full max-w-xs">
          {text.button}
        </Link>
      </section>

      <section className="mx-auto max-w-md px-6 py-12">
        <h2 className="text-center text-3xl font-semibold">{text.stepsTitle}</h2>
        <ol className="mt-8 space-y-4">
          {text.steps.map(([t, d], i) => (
            <li key={t} className="card flex gap-4">
              <span className="font-serif text-4xl leading-none text-gold">{i + 1}</span>
              <div>
                <h3 className="text-xl font-semibold">{t}</h3>
                <p className="mt-1 text-sm text-mute">{d}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-12 text-center">
          <Link href="/login" className="text-sm text-mute underline underline-offset-4">{text.admin}</Link>
        </p>
      </section>
    </main>
  );
}
