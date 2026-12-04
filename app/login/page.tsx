"use client";
import { useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase-browser";

// Google OAuth client IDs (public values, safe in client code).
// Web client  = used by the website and as the "server" client for the Android app.
// Android client = matches the app's package name + SHA-1 in Google Cloud.
// Both must ALSO be listed in Supabase > Auth > Providers > Google > Authorized Client IDs.
const WEB_CLIENT_ID =
  process.env.NEXT_PUBLIC_GOOGLE_WEB_CLIENT_ID ??
  "877829327433-psfehmpduhvt82ug46phmc8s34alcch1.apps.googleusercontent.com";
const ANDROID_CLIENT_ID =
  process.env.NEXT_PUBLIC_GOOGLE_ANDROID_CLIENT_ID ??
  "877829327433-afjn1r07g40rd70rjs86uoogeeoirl29.apps.googleusercontent.com";

void ANDROID_CLIENT_ID;

export default function LoginPage() {
  const [error, setError] = useState("");
  const [inWebView, setInWebView] = useState(false);
  const [native, setNative] = useState(false);

  useEffect(() => {
    const w = window as any;
    const isNative = !!(w.Capacitor?.isNativePlatform?.() && w.Capacitor?.Plugins?.GoogleAuth);
    setNative(isNative);
    // Google blocks normal OAuth inside embedded Android WebViews ("disallowed_useragent").
    setInWebView(!isNative && /; wv\)/.test(navigator.userAgent));
  }, []);

  async function nativeSignIn() {
    const plugin = (window as any).Capacitor.Plugins.GoogleAuth;
    await plugin.initialize?.({
      clientId: WEB_CLIENT_ID,
      scopes: ["profile", "email"],
      grantOfflineAccess: true,
    });
    const res = await plugin.signIn();
    const idToken = res?.authentication?.idToken ?? res?.idToken;
    if (!idToken) throw new Error("Google did not return an ID token");
    const { error } = await supabaseBrowser().auth.signInWithIdToken({
      provider: "google",
      token: idToken,
    });
    if (error) throw error;
    window.location.href = "/admin/dashboard";
  }

  async function signInWithGoogle() {
    setError("");
    try {
      if (native) return await nativeSignIn();
      await supabaseBrowser().auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: `${location.origin}/auth/callback?next=/admin/dashboard` },
      });
    } catch (e: any) {
      setError(e?.message ?? "Sign-in failed");
    }
  }

  function openInChrome() {
    window.location.href = `intent://${location.host}/login#Intent;scheme=https;package=com.android.chrome;end`;
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col items-center justify-center gap-6 px-6 text-center">
      <p className="text-[11px] uppercase tracking-[.3em] text-gold">Your Studio Name</p>
      <h1 className="text-4xl font-semibold">Welcome</h1>
      <button onClick={signInWithGoogle} className="btn w-full">Continue with Google</button>
      {inWebView && (
        <div className="w-full space-y-2">
          <p className="text-xs text-mute">Google sign-in is blocked inside this app view. Open in Chrome to continue.</p>
          <button onClick={openInChrome} className="btn w-full">Open in Chrome</button>
        </div>
      )}
      {error && <p className="text-xs text-red-400">{error}</p>}
      <p className="text-xs text-mute">We only collect your Google name and email, so we know who opened the gallery.</p>
    </main>
  );
}
