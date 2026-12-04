import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase-server";

export const dynamic = "force-dynamic";

export default async function NotAdmin() {
  const supabase = supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (isAdmin) redirect("/admin/dashboard");
  return (
    <main className="mx-auto max-w-md space-y-4 p-6">
      <h1 className="text-3xl font-semibold">Not an admin</h1>
      <p className="text-mute">To make this account the admin, run this once in the Supabase SQL editor:</p>
      <pre className="overflow-x-auto rounded-xl bg-ink p-4 text-xs text-ivory">{`insert into admins (user_id) values ('${user.id}');`}</pre>
    </main>
  );
}
