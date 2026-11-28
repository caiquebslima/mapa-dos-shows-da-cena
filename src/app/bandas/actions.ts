"use server";

import { headers } from "next/headers";
import { handleBandSuggestion, type SuggestionResult } from "@/lib/submissions/suggest";
import { verifyTurnstile } from "@/lib/submissions/turnstile";

/** A visitor's correction for a band page (name, Instagram, Spotify, start year), pending review. */
export async function suggestBandFix(input: unknown): Promise<SuggestionResult> {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? h.get("x-real-ip");
  return handleBandSuggestion(input, { ip, verifyCaptcha: verifyTurnstile });
}
