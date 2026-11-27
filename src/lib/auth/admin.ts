import "server-only";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createServerClient } from "@/lib/supabase/server";

async function currentAdmin(): Promise<{ email: string | null; isAdmin: boolean }> {
  await connection(); // per-request: never prerendered or cached
  const db = await createServerClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user?.email) return { email: null, isAdmin: false };
  // Same check RLS uses: the email must be in public.admins.
  const { data } = await db.rpc("is_admin");
  return { email: user.email, isAdmin: data === true };
}

/** First line of every admin page and admin action: no session → login; not allowlisted → sem-acesso. */
export async function requireAdmin(): Promise<{ email: string }> {
  const { email, isAdmin } = await currentAdmin();
  if (!email) redirect("/admin/login");
  if (!isAdmin) redirect("/admin/sem-acesso");
  return { email };
}

/** Same check without redirecting (e.g. the public form auto-approves admin submissions). */
export async function isAdminSession(): Promise<boolean> {
  return (await currentAdmin()).isAdmin;
}
