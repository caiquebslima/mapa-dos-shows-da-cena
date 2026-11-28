import { cleanUrl, normalizeName, stripInvisible } from "@/lib/text";

// Corrections visitors suggest on a band page. Validation only: storing them (with captcha and rate
// limit) is in ./suggest.ts, applying them is the admin's review (src/lib/admin/review.ts).
//
// The value comes from a free text area, so it's treated as plain text all the way: capped in length,
// stripped of invisible characters, and each field accepts only its own shape (a name without markup
// or links, a link on that one site, four digits). It's stored through parameterized queries and
// rendered by React, which escapes it; it's never put into HTML, a URL or a query by hand.

/** Longest text accepted before any cleaning (a name is 80, a link a few hundred). */
const MAX_RAW = 1000;

export const SUGGESTION_FIELDS = ["name", "instagram", "spotify", "founded_year"] as const;
export type SuggestionField = (typeof SUGGESTION_FIELDS)[number];

export type BandSuggestion = { band: string; field: SuggestionField; value: string };
type Result = { ok: true; data: BandSuggestion } | { ok: false; errors: Record<string, string> };

/** A cleaned http(s) URL on one of `hosts` (or their subdomains), or null. */
function urlOn(value: string, hosts: string[]): string | null {
  const clean = cleanUrl(value);
  if (!clean) return null;
  const host = new URL(clean).hostname;
  return hosts.some((h) => host === h || host.endsWith(`.${h}`)) ? clean : null;
}

/** Validates a suggestion. `year` is the current São Paulo year (the latest start year allowed). */
export function parseBandSuggestion(input: unknown, year: string): Result {
  const i = (input ?? {}) as Record<string, unknown>;
  const band = typeof i.band === "string" ? i.band.trim() : "";
  const typed = typeof i.value === "string" ? i.value : "";
  if (typed.length > MAX_RAW) return { ok: false, errors: { value: "Texto longo demais" } };
  const raw = stripInvisible(typed);
  const field = i.field as SuggestionField;
  if (!band || band.length > 200) return { ok: false, errors: { form: "Banda não encontrada" } };
  if (!SUGGESTION_FIELDS.includes(field))
    return { ok: false, errors: { form: "Escolha o que corrigir" } };

  let value: string | null = null;
  let error = "";
  switch (field) {
    case "name":
      if (/[<>]|:\/\/|www\./i.test(raw))
        return { ok: false, errors: { value: "Escreva só o nome, sem links nem símbolos < >" } };
      value = normalizeName(raw);
      if (!value || value.length > 80) [value, error] = [null, "Escreva o nome (até 80 letras)"];
      break;
    case "instagram":
      value = urlOn(raw, ["instagram.com"]);
      error = "Use um link do Instagram (instagram.com/…)";
      break;
    case "spotify":
      value = urlOn(raw, ["open.spotify.com", "spotify.link"]);
      error = "Use um link do Spotify (open.spotify.com/…)";
      break;
    case "founded_year": {
      const y = raw.trim();
      value = /^\d{4}$/.test(y) && y >= "1950" && y <= year ? y : null;
      error = `Escreva um ano entre 1950 e ${year}`;
      break;
    }
  }
  return value
    ? { ok: true, data: { band, field, value } }
    : { ok: false, errors: { value: error } };
}

/** How each field is named in the admin. */
export const SUGGESTION_LABEL: Record<SuggestionField, string> = {
  name: "Nome",
  instagram: "Instagram",
  spotify: "Spotify",
  founded_year: "Ano de início",
};
