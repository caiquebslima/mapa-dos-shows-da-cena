import { z } from "zod";
import { MAX_BANDS } from "@/lib/submissions/schema";
import { normalizeName, searchKey } from "@/lib/text";

/** One lineup entry from the admin editor: an existing band, or a new name to create. */
export type LineupEntry = { id: string } | { name: string };

const entry = z.union([
  z.object({ id: z.uuid() }),
  z.object({
    name: z
      .string()
      .transform(normalizeName)
      .pipe(z.string().min(1, "Nome da banda vazio").max(80, "Nome muito longo (máximo 80)")),
  }),
]);

const lineup = z
  .array(entry)
  .min(1, "Escolha pelo menos uma banda")
  .max(MAX_BANDS, "Máximo de 20 bandas por show");

/** Parses the editor's JSON (headliner first). Repeated bands keep their first position. */
export function parseLineup(
  json: string,
): { ok: true; lineup: LineupEntry[] } | { ok: false; error: string } {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return { ok: false, error: "Lista de bandas inválida" };
  }
  const parsed = lineup.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const seen = new Set<string>();
  const out = parsed.data.filter((e) => {
    const k = "id" in e ? e.id : `name:${searchKey(e.name)}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  return { ok: true, lineup: out };
}
