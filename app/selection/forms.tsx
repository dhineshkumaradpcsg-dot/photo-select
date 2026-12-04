"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase-browser";
import { strings as t } from "@/lib/strings";

export function GoogleButton({ next }: { next: string }) {
  async function go() {
    await supabaseBrowser().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
    });
  }
  return <button onClick={go} className="btn w-full">{t.signInButton}</button>;
}

export function CodeForm({ initialCode }: { initialCode: string }) {
  const router = useRouter();
  const [code, setCode] = useState(initialCode);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/selection/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error ?? "Something went wrong.");
      else router.push(`/selection/${data.eventId}`);
    } catch {
      setError("No connection. Please try again.");
    }
    setBusy(false);
  }

  async function signOut() {
    await supabaseBrowser().auth.signOut();
    router.refresh();
  }

  return (
    <form onSubmit={submit}>
      <input
        value={code}
        onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 8))}
        inputMode="numeric"
        autoComplete="one-time-code"
        placeholder="••••••"
        aria-label="Event code"
        className="input mt-2 text-center font-serif text-4xl tracking-[.3em]"
      />
      <p className="mt-2 min-h-[20px] text-sm text-red-700" role="alert">{error}</p>
      <button className="btn-gold mt-2 w-full" disabled={busy || code.length < 6}>
        {busy ? "Checking…" : t.codeButton}
      </button>
      <button type="button" onClick={signOut} className="mt-5 block w-full text-center text-xs text-mute underline underline-offset-4">
        {t.wrongAccount}
      </button>
    </form>
  );
}
