import { describe, expect, it } from "vitest";
import { parseEventsCsv } from "@/lib/import/events-csv";

const header =
  "casa,data,hora,bandas,ingresso_url,preco_min,preco_max,gratis,cancelado,fonte_url,obs";
const csv = (...rows: string[]) => [header, ...rows].join("\n");

describe("parseEventsCsv", () => {
  it("parses a row into a São Paulo start time and an ordered lineup", () => {
    const { rows, errors } = parseEventsCsv(
      csv(
        'Casa Rockambole,2026-12-05,21:00,"Gürgel; Schlop",https://x.com/t?fbclid=1,20,40,nao,nao,https://instagram.com/p/1,',
      ),
    );
    expect(errors).toEqual([]);
    expect(rows[0]).toMatchObject({
      line: 2,
      casa: "Casa Rockambole",
      starts_at: "2026-12-05T21:00:00-03:00",
      bands: ["Gürgel", "Schlop"],
      ticket_url: "https://x.com/t",
      price_min: 20,
      price_max: 40,
      is_free: false,
      canceled: false,
    });
  });

  it("reports bad dates with the spreadsheet line number, in Portuguese", () => {
    const { errors } = parseEventsCsv(csv("Picles,5/12,21:00,Schlop,,,,nao,nao,,"));
    expect(errors).toEqual([
      { line: 2, message: 'linha 2: data inválida "5/12" (use AAAA-MM-DD)' },
    ]);
  });

  it("limits a lineup to 20 bands", () => {
    const bands = Array.from({ length: 21 }, (_, i) => `B${i}`).join("; ");
    expect(
      parseEventsCsv(csv(`Picles,2026-12-05,21:00,"${bands}",,,,nao,nao,,`)).errors[0].message,
    ).toBe("linha 2: Máximo de 20 bandas por show");
  });

  it("refuses a free show with a price", () => {
    expect(
      parseEventsCsv(csv("Picles,2026-12-05,21:00,Schlop,,10,,sim,nao,,")).errors[0].message,
    ).toBe("linha 2: show grátis não pode ter preço");
  });

  it("handles a BOM, CRLF line endings and blank rows", () => {
    const text =
      "﻿" + [header, "Picles,2026-12-05,20:30,Schlop,,,,sim,nao,,", ",,,,,,,,,,"].join("\r\n");
    const { rows, errors } = parseEventsCsv(text);
    expect(errors).toEqual([]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ starts_at: "2026-12-05T20:30:00-03:00", is_free: true });
  });

  it("gives each show a stable reference from venue, date and time", () => {
    const a = parseEventsCsv(csv("Picles,2026-12-05,21:00,Schlop,,,,nao,nao,,")).rows[0];
    const b = parseEventsCsv(csv("PICLES,2026-12-05,21:00,Lotico,,,,nao,nao,,")).rows[0];
    expect(a.source_ref).toBe(b.source_ref);
    expect(a.source_ref.startsWith("planilha:")).toBe(true);
  });
});
