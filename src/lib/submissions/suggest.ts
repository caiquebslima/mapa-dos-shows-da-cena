import "server-only";
import { dayKey } from "@/lib/dates";
import { createAdminClient } from "@/lib/supabase/admin";
import { parseBandSuggestion } from "./band-suggestion";
import { underRateLimit } from "./submit";

export type SuggestionResult = { ok: true } | { ok: false; errors: Record<string, string> };

type Context = {
  ip: string | null;
  verifyCaptcha: (token: string, ip: string | null) => Promise<boolean>;
};

/** Stores a visitor's correction for a band, pending review. Same captcha and rate limit as shows. */
export async function handleBandSuggestion(
  input: unknown,
  ctx: Context,
): Promise<SuggestionResult> {
  const parsed = parseBandSuggestion(input, dayKey(new Date()).slice(0, 4));
  if (!parsed.ok) return parsed;
  const token = (input as { turnstileToken?: unknown }).turnstileToken;
  if (!(await ctx.verifyCaptcha(typeof token === "string" ? token : "", ctx.ip)))
    return {
      ok: false,
      errors: { form: "Não deu para confirmar que você não é um robô. Tente de novo." },
    };
  const db = createAdminClient();
  if (!(await underRateLimit(db, ctx.ip)))
    return {
      ok: false,
      errors: { form: "Muitos envios seguidos. Espere um pouco e tente de novo." },
    };
  const { data: band } = await db
    .from("bands")
    .select("id")
    .eq("slug", parsed.data.band)
    .eq("status", "approved")
    .maybeSingle();
  if (!band) return { ok: false, errors: { form: "Banda não encontrada" } };
  const { error } = await db
    .from("band_suggestions")
    .insert({ band_id: band.id, field: parsed.data.field, value: parsed.data.value });
  if (error) throw error;
  return { ok: true };
}
