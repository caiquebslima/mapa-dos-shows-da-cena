import { stripInvisible } from "@/lib/text";

// Corrections visitors suggest on a band page. Validation only: storing them (with captcha and rate
// limit) is in ./suggest.ts; an admin reads them and changes the band by hand (src/app/admin).
//
// The text is free (links, a Google Maps place, a spelling), so it's treated as plain text all the
// way: capped in length, stripped of invisible characters, refused with < or >. It's stored through
// parameterized queries and rendered by React, which escapes it; it's never put into HTML, a URL or
// a query by hand, and links in it are never made clickable.

/** What can be wrong, in the order the form shows them. */
export const SUGGESTION_FIELDS = ["name", "instagram", "spotify", "founded_year", "other"] as const;
export type SuggestionField = (typeof SUGGESTION_FIELDS)[number];

/** How each topic is named in the form and the admin. */
export const SUGGESTION_LABEL: Record<SuggestionField, string> = {
  name: "Nome",
  instagram: "Instagram",
  spotify: "Spotify",
  founded_year: "Ano de início",
  other: "Outra coisa",
};

export type BandSuggestion = { band: string; fields: SuggestionField[]; value: string };
type Result = { ok: true; data: BandSuggestion } | { ok: false; errors: Record<string, string> };

const MAX_TEXT = 1500;

/** Validates a suggestion: the band, at least one topic, and the text. */
export function parseBandSuggestion(input: unknown): Result {
  const i = (input ?? {}) as Record<string, unknown>;
  const band = typeof i.band === "string" ? i.band.trim() : "";
  if (!band || band.length > 200) return { ok: false, errors: { form: "Banda não encontrada" } };

  const picked = Array.isArray(i.fields) ? i.fields : [];
  const fields = SUGGESTION_FIELDS.filter((f) => picked.includes(f));
  if (fields.length === 0)
    return { ok: false, errors: { fields: "Marque o que está errado ou faltando" } };

  const typed = typeof i.value === "string" ? i.value : "";
  if (typed.length > MAX_TEXT + 500)
    return { ok: false, errors: { value: `Texto longo demais (máximo ${MAX_TEXT})` } };
  const value = stripInvisible(typed)
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (value.length < 3)
    return { ok: false, errors: { value: "Conte o que corrigir (pelo menos 3 letras)" } };
  if (value.length > MAX_TEXT)
    return { ok: false, errors: { value: `Texto longo demais (máximo ${MAX_TEXT})` } };
  if (/[<>]/.test(value)) return { ok: false, errors: { value: "Escreva sem os símbolos < e >" } };
  return { ok: true, data: { band, fields, value } };
}
