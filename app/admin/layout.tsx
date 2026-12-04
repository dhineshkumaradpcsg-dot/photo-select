import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { signOut } from "./actions";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireAdmin();
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 border-b border-sand bg-ivory/90 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-5 py-3">
          <Link href="/admin/dashboard" className="font-serif text-2xl font-semibold">
            Studio <span className="text-gold">Admin</span>
          </Link>
          <form action={signOut}>
            <button className="text-sm text-mute underline underline-offset-4" title={user.email ?? ""}>Sign out</button>
          </form>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-5 pb-16 pt-6">{children}</main>
    </div>
  );
}
