"use server";

import { redirect } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";

export async function signOut() {
  const db = await createServerClient();
  await db.auth.signOut();
  redirect("/admin/login");
}
