// Imports Caique's event spreadsheet (CSV). Dry run by default; pass --apply to write.
//   npm run import:events -- data/eventos.csv          (dry run)
//   npm run import:events -- data/eventos.csv --apply
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/db/types";
import { importEvents } from "../src/lib/import/apply";
import { looksLikeSeveralBands, parseEventsCsv } from "../src/lib/import/events-csv";

try {
  process.loadEnvFile(".env.local");
} catch {
  // No .env.local: use the environment.
}

async function main() {
  const file = process.argv.find((a) => a.endsWith(".csv"));
  const apply = process.argv.includes("--apply");
  if (!file) throw new Error("Usage: npm run import:events -- <file.csv> [--apply]");

  const { rows, errors } = parseEventsCsv(readFileSync(file, "utf8"));
  errors.forEach((e) => console.log(`✗ ${e.message}`));
  const db = createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: { persistSession: false },
    },
  );
  const report = await importEvents(db, rows, { apply: apply && errors.length === 0 });

  for (const v of report.unknownVenues)
    console.log(
      `✗ linha ${v.line}: casa desconhecida "${v.name}"${v.suggestions.length ? ` (você quis dizer: ${v.suggestions.join(", ")}?)` : ""}`,
    );
  // One per line: a name can contain commas ("Querida, Faça as Malas!").
  if (report.newBands.length) {
    console.log("bandas novas (confira a grafia):");
    for (const name of report.newBands)
      console.log(
        looksLikeSeveralBands(name)
          ? `  - ${name}   ← parecem duas bandas? Separe com ";" na planilha`
          : `  - ${name}`,
      );
  }
  console.log(
    `${rows.length} linhas válidas: ${report.created} shows novos, ${report.updated} atualizados.`,
  );

  if (!apply)
    return console.log("Teste: nada foi gravado. Rode de novo com --apply para publicar.");
  if (!report.applied) {
    console.log("Nada foi gravado: corrija os erros acima e rode de novo.");
    process.exit(1);
  }
  console.log("Publicado.");
  if (process.env.REVALIDATE_URL) {
    const res = await fetch(process.env.REVALIDATE_URL, {
      method: "POST",
      headers: { "x-revalidate-secret": process.env.REVALIDATE_SECRET ?? "" },
    });
    console.log(
      res.ok
        ? "Site atualizado."
        : `Não deu para atualizar o site agora (${res.status}); ele atualiza à meia-noite.`,
    );
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
