"use client";

import { useState } from "react";
import { createBrowserClient } from "@/lib/supabase/browser";

export function GoogleLoginButton() {
  const [error, setError] = useState<string | null>(null);
  async function login() {
    const { error } = await createBrowserClient().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback?next=/admin` },
    });
    if (error) setError("Não deu para abrir o login do Google. Tente de novo.");
  }
  return (
    <>
      <button type="button" className="text-button" onClick={login}>
        Entrar com Google
      </button>
      {error && <p role="alert">{error}</p>}
    </>
  );
}
