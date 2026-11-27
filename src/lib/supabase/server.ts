import "server-only";
import { createClient } from "@supabase/supabase-js";
import { createServerClient as createSsrClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "@/lib/db/types";

const url = () => process.env.NEXT_PUBLIC_SUPABASE_URL!;
const anonKey = () => process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

/** Anon client without cookies, for cached public pages (RLS: approved rows only). */
export function createPublicClient() {
  return createClient<Database>(url(), anonKey(), { auth: { persistSession: false } });
}

/** Cookie-aware client acting as the signed-in user. Admin pages and actions only (makes the route dynamic). */
export async function createServerClient() {
  const store = await cookies();
  return createSsrClient<Database>(url(), anonKey(), {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // Called from a Server Component: cookies are read-only there; the proxy refreshes the session.
        }
      },
    },
  });
}
