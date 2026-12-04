"use client";
import { supabaseBrowser } from "@/lib/supabase-browser";

export default function LoginPage() {
  async function signInWithGoogle() {
    await supabaseBrowser().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${location.origin}/auth/callback?next=/admin/dashboard` },
    });
  }
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col items-center justify-center gap-6 px-6 text-center">
      <p className="text-[11px] uppercase tracking-[.3em] text-gold">Your Studio Name</p>
      <h1 className="text-4xl font-semibold">Welcome</h1>
      <button onClick={signInWithGoogle} className="btn w-full">Continue with Google</button>
      <p className="text-xs text-mute">We only collect your Google name and email, so we know who opened the gallery.</p>
    </main>
  );
}
