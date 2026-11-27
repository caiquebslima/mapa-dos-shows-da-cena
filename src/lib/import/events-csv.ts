import { createHash } from "node:crypto";
import { parse } from "csv-parse/sync";
import { MAX_BANDS } from "@/lib/submissions/schema";
import { cleanUrl, normalizeName, searchKey } from "@/lib/text";

// Parses Caique's event spreadsheet (data/events-template.csv columns). Errors use spreadsheet line numbers.

export type ImportRow = {
  line: number;
  casa: string;
  starts_at: string;
  bands: string[];
  ticket_url: string | null;
  price_min: number | null;
  price_max: number | null;
  is_free: boolean;
  canceled: boolean;
  fonte_url: string | null;
  obs: string | null;
  source_ref: string;
};

const yes = (v: string) => ["sim", "s", "yes", "x", "true"].includes(searchKey(v));

export function parseEventsCsv(csv: string): {
  rows: ImportRow[];
  errors: { line: number; message: string }[];
} {
  const records: Record<string, string>[] = parse(csv, {
    bom: true,
    columns: true,
    skip_empty_lines: true,
    trim: true,
  });
  const rows: ImportRow[] = [];
  const errors: { line: number; message: string }[] = [];

  records.forEach((r, i) => {
    const line = i + 2; // header is line 1
    if (Object.values(r).every((v) => !v)) return;
    const err = (message: string) => errors.push({ line, message: `linha ${line}: ${message}` });
    const casa = normalizeName(r.casa ?? "");
    const data = r.data ?? "";
    const hora = r.hora ?? "";
    const bands = (r.bandas ?? "").split(";").map(normalizeName).filter(Boolean);
    const money = (v: string | undefined) => (v ? Number(v.replace(",", ".")) : null);
    const price_min = money(r.preco_min);
    const price_max = money(r.preco_max);
    const is_free = yes(r.gratis ?? "");

    if (!casa) return void err("falta a casa");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data))
      return void err(`data inválida "${data}" (use AAAA-MM-DD)`);
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(hora))
      return void err(`horário inválido "${hora}" (use HH:MM)`);
    if (bands.length === 0) return void err("falta pelo menos uma banda");
    if (bands.length > MAX_BANDS) return void err("Máximo de 20 bandas por show");
    if ([price_min, price_max].some((p) => p !== null && !(p >= 0)))
      return void err("preço inválido");
    if (price_min !== null && price_max !== null && price_min > price_max)
      return void err("o preço máximo não pode ser menor que o mínimo");
    if (is_free && (price_min || price_max)) return void err("show grátis não pode ter preço");
    if (r.ingresso_url && !cleanUrl(r.ingresso_url))
      return void err(`link de ingresso inválido "${r.ingresso_url}"`);

    rows.push({
      line,
      casa,
      starts_at: `${data}T${hora}:00-03:00`,
      bands,
      ticket_url: r.ingresso_url ? cleanUrl(r.ingresso_url) : null,
      price_min,
      price_max,
      is_free,
      canceled: yes(r.cancelado ?? ""),
      fonte_url: r.fonte_url ? cleanUrl(r.fonte_url) : null,
      obs: r.obs || null,
      source_ref:
        "planilha:" +
        createHash("sha1")
          .update(`${searchKey(casa)}|${data}|${hora}`)
          .digest("hex"),
    });
  });
  return { rows, errors };
}
