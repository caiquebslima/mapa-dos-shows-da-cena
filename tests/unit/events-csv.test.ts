import { describe, expect, it } from "vitest";
import { looksLikeSeveralBands, parseEventsCsv } from "@/lib/import/events-csv";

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
    const { errors } = parseEventsCsv(csv("Picles,5 de dez,21:00,Schlop,,,,nao,nao,,"));
    expect(errors).toEqual([
      { line: 2, message: 'linha 2: data inválida "5 de dez" (use AAAA-MM-DD ou DD/MM/AAAA)' },
    ]);
  });

  it("rejects dates that don't exist on the calendar", () => {
    const { errors } = parseEventsCsv(csv("Picles,2026-02-30,21:00,Schlop,,,,nao,nao,,"));
    expect(errors[0].message).toBe(
      'linha 2: data inválida "2026-02-30" (use AAAA-MM-DD ou DD/MM/AAAA)',
    );
    expect(parseEventsCsv(csv("Picles,30/02/2026,21:00,Schlop,,,,nao,nao,,")).errors).toHaveLength(
      1,
    );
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

  it("accepts the formats people actually type: dd/mm/yyyy, dd/mm, 20, 18h, 19:30", () => {
    const today = new Date("2026-11-27T12:00:00-03:00");
    const { rows, errors } = parseEventsCsv(
      csv(
        "74club,18/12/2026,19:00,Paura,,,,,,,",
        "Algohits,30/11,20,Pedro Lanches,,,,,,,",
        "Veganasso,11/12,18h,Vinco,,,,,,,",
        "Algohits,12/12,19:30,quebec,,,,,,,",
        "Picles,2/1,21h30,Yma,,,,,,,",
      ),
      today,
    );
    expect(errors).toEqual([]);
    expect(rows.map((r) => r.starts_at)).toEqual([
      "2026-12-18T19:00:00-03:00",
      "2026-11-30T20:00:00-03:00",
      "2026-12-11T18:00:00-03:00",
      "2026-12-12T19:30:00-03:00",
      "2027-01-02T21:30:00-03:00", // no year and already past this year: next year
    ]);
  });

  it("splits bands on commas (or ;), but not inside parentheses or on ' e '", () => {
    const { rows } = parseEventsCsv(
      csv(
        'Algohits,19/12,15,"celacanto, coroa, yuri e os terráqueos, (querida, faça as malas!) e ouriço",,,,,,,',
      ),
    );
    expect(rows[0].bands).toEqual([
      "celacanto",
      "coroa",
      "yuri e os terráqueos",
      "(querida, faça as malas!) e ouriço",
    ]);
    expect(parseEventsCsv(csv('Picles,05/12,18,"A; B, C",,,,,,,')).rows[0].bands).toEqual([
      "A",
      "B, C",
    ]);
  });

  it("uses the first column when a header repeats and skips rows with no show", () => {
    const text = [
      header + ",,,,,casa",
      "74club,19/12/2026,19:00,Garage Fuzz,,,,,,,,,,,,321 club bar",
      ",,,,,,,,,,,,,,,Armazém 77",
    ].join("\n");
    const { rows, errors } = parseEventsCsv(text);
    expect(errors).toEqual([]);
    expect(rows).toHaveLength(1);
    expect(rows[0].casa).toBe("74club");
  });
});

describe("looksLikeSeveralBands", () => {
  it("flags names joined by e, &, +, /, x or feat.", () => {
    for (const name of [
      "planoreal e saginata",
      "Farme & Hixizine",
      "Paura + Statues on fire",
      "Ultimato / Malvina",
      "Banda x Outra",
      "Lauiz feat. Lorena Moura",
    ])
      expect(looksLikeSeveralBands(name), name).toBe(true);
  });

  it("leaves ordinary names alone", () => {
    for (const name of ["Querida, Faça as Malas!", "Gürgel", "Xadrez", "Exército", "Desgraça"])
      expect(looksLikeSeveralBands(name), name).toBe(false);
  });
});
