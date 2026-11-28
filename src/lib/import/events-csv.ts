import { parse } from "csv-parse/sync";
import { dayKey } from "@/lib/dates";
import { MAX_BANDS } from "@/lib/submissions/schema";
import { cleanUrl, normalizeName, searchKey } from "@/lib/text";

// Parses the event spreadsheet (columns of data/events-template.csv). Accepts the formats people
// actually type: dates "2026-12-18", "18/12/2026" or "30/11"; times "19:00", "19:30", "20", "18h", "21h30";
// bands separated by ";" or, when there's no ";", by commas outside parentheses.
// Errors use spreadsheet line numbers (header = line 1).

export type ImportRow = {
  line: number;
  casa: string;
  /** "YYYY-MM-DD" (São Paulo calendar day) and "HH:MM", kept separately for the import reference. */
  date: string;
  time: string;
  starts_at: string;
  bands: string[];
  ticket_url: string | null;
  price_min: number | null;
  price_max: number | null;
  is_free: boolean;
  canceled: boolean;
  fonte_url: string | null;
  obs: string | null;
};

const COLUMNS = [
  "casa",
  "data",
  "hora",
  "bandas",
  "ingresso_url",
  "preco_min",
  "preco_max",
  "gratis",
  "cancelado",
  "fonte_url",
  "obs",
] as const;
type Column = (typeof COLUMNS)[number];

const yes = (v: string) => ["sim", "s", "yes", "x", "true"].includes(searchKey(v));
const pad = (n: number | string) => String(n).padStart(2, "0");
const isRealDate = (iso: string) => new Date(`${iso}T12:00:00Z`).toISOString().startsWith(iso);

/** "2026-12-18" | "18/12/2026" | "18/12" → "YYYY-MM-DD", or null. A date without a year that has
 * already passed (more than a week ago) is read as next year's. */
function parseDate(raw: string, today: Date): string | null {
  let iso: string | null = null;
  const v = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) iso = v;
  const br = v.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?$/);
  if (br) {
    const [, d, m, y] = br;
    const thisYear = Number(dayKey(today).slice(0, 4));
    iso = `${y ?? thisYear}-${pad(m)}-${pad(d)}`;
    if (!y && isRealDate(iso)) {
      const weekAgo = dayKey(new Date(today.getTime() - 7 * 86400_000));
      if (iso < weekAgo) iso = `${thisYear + 1}-${pad(m)}-${pad(d)}`;
    }
  }
  return iso && isRealDate(iso) ? iso : null;
}

/** "19:00" | "19:30" | "20" | "18h" | "21h30" → "HH:MM", or null. */
function parseTime(raw: string): string | null {
  const m = raw
    .trim()
    .toLowerCase()
    .match(/^(\d{1,2})(?:[:h](\d{2})?)?h?$/);
  if (!m) return null;
  const [h, min] = [Number(m[1]), Number(m[2] ?? 0)];
  return h <= 23 && min <= 59 ? `${pad(h)}:${pad(min)}` : null;
}

/** Splits on ";" when present; otherwise on commas that aren't inside parentheses. Never on " e ". */
function splitBands(raw: string): string[] {
  if (raw.includes(";")) return raw.split(";").map(normalizeName).filter(Boolean);
  const out: string[] = [];
  let depth = 0;
  let cur = "";
  for (const ch of raw) {
    if (ch === "(") depth++;
    if (ch === ")") depth = Math.max(0, depth - 1);
    if (ch === "," && depth === 0) {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out.map(normalizeName).filter(Boolean);
}

export function parseEventsCsv(
  csv: string,
  today: Date = new Date(),
): { rows: ImportRow[]; errors: { line: number; message: string }[] } {
  const table: string[][] = parse(csv, {
    bom: true,
    relax_column_count: true,
    skip_empty_lines: true,
    trim: true,
  });
  const header = (table[0] ?? []).map((h) => searchKey(h));
  // First occurrence wins when a header repeats (e.g. a venue list pasted in a later "casa" column).
  const idx = Object.fromEntries(COLUMNS.map((c) => [c, header.indexOf(c)])) as Record<
    Column,
    number
  >;
  const rows: ImportRow[] = [];
  const errors: { line: number; message: string }[] = [];

  table.slice(1).forEach((cells, i) => {
    const line = i + 2;
    const get = (c: Column) => (idx[c] >= 0 ? (cells[idx[c]] ?? "").trim() : "");
    const err = (message: string) => errors.push({ line, message: `linha ${line}: ${message}` });
    // Rows without the show's own columns (venue, date, time, bands) are notes or lists, not shows.
    if (!get("casa") && !get("data") && !get("hora") && !get("bandas")) return;

    const casa = normalizeName(get("casa"));
    const date = parseDate(get("data"), today);
    const time = parseTime(get("hora"));
    const bands = splitBands(get("bandas"));
    const money = (v: string) => (v ? Number(v.replace(",", ".")) : null);
    const price_min = money(get("preco_min"));
    const price_max = money(get("preco_max"));
    const is_free = yes(get("gratis"));
    const ticket = get("ingresso_url");

    if (!casa) return void err("falta a casa");
    if (!date) return void err(`data inválida "${get("data")}" (use AAAA-MM-DD ou DD/MM/AAAA)`);
    if (!time) return void err(`horário inválido "${get("hora")}" (use HH:MM)`);
    if (bands.length === 0) return void err("falta pelo menos uma banda");
    if (bands.length > MAX_BANDS) return void err("Máximo de 20 bandas por show");
    if ([price_min, price_max].some((p) => p !== null && !(p >= 0)))
      return void err("preço inválido");
    if (price_min !== null && price_max !== null && price_min > price_max)
      return void err("o preço máximo não pode ser menor que o mínimo");
    if (is_free && (price_min || price_max)) return void err("show grátis não pode ter preço");
    if (ticket && !cleanUrl(ticket)) return void err(`link de ingresso inválido "${ticket}"`);

    rows.push({
      line,
      casa,
      date,
      time,
      starts_at: `${date}T${time}:00-03:00`,
      bands,
      ticket_url: ticket ? cleanUrl(ticket) : null,
      price_min,
      price_max,
      is_free,
      canceled: yes(get("cancelado")),
      fonte_url: get("fonte_url") ? cleanUrl(get("fonte_url")) : null,
      obs: get("obs") || null,
    });
  });
  return { rows, errors };
}

/** True when a band name looks like two acts joined by "e", "&", "+", "/", "x" or "feat." (e.g. a lineup
 * typed with "e" instead of ";"). Real names can match too ("Bella e o Olmo da Bruxa"); it's a hint for
 * the dry run, never a rule. */
export function looksLikeSeveralBands(name: string): boolean {
  return /\s(e|x|&|\+|\/|feat\.?|ft\.?)\s/i.test(` ${name} `.replace(/\s*([&+/])\s*/g, " $1 "));
}
