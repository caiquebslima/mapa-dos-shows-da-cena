// Test-only sign-in: creates a password user on the local Supabase and puts its session cookies
// (the same ones Google login would set) into the browser context.
import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";
import type { BrowserContext } from "@playwright/test";

process.loadEnvFile(".env.local");
const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const service = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false },
});

export async function signInAs(context: BrowserContext, email: string, { admin = false } = {}) {
  const password = "e2e-password-123";
  await service.auth.admin.createUser({ email, password, email_confirm: true });
  await service.from("dev_settings").upsert({ key: "allow_password_admins", value: "true" });
  if (admin) await service.from("admins").upsert({ email });
  else await service.from("admins").delete().eq("email", email);

  const jar: { name: string; value: string }[] = [];
  const client = createServerClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => jar,
      setAll: (list) => list.forEach(({ name, value }) => jar.push({ name, value })),
    },
  });
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;
  await context.addCookies(jar.map((c) => ({ ...c, domain: "localhost", path: "/" })));
}
