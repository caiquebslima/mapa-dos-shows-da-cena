import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/auth/safe-next";
import { createServerClient } from "@/lib/supabase/server";

// Google sends the user back here with a one-time code; trade it for a session cookie.
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const target = safeNext(request.nextUrl.searchParams.get("next"));
  if (code) {
    const db = await createServerClient();
    const { error } = await db.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(target, request.url));
  }
  return NextResponse.redirect(new URL("/admin/login?erro=1", request.url));
}
