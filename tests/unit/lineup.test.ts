import { describe, expect, it } from "vitest";
import { parseLineup } from "@/lib/admin/lineup";

const A = "7b0d3f0e-6a52-4a8a-9d3a-1f1f3c2b1a00";
const B = "7b0d3f0e-6a52-4a8a-9d3a-1f1f3c2b1a01";

describe("parseLineup", () => {
  it("keeps order, existing ids and new names (normalized)", () => {
    const r = parseLineup(JSON.stringify([{ id: A }, { name: "  Nova   Banda " }, { id: B }]));
    expect(r).toEqual({ ok: true, lineup: [{ id: A }, { name: "Nova Banda" }, { id: B }] });
  });

  it("drops repeated bands, keeping the first position", () => {
    const r = parseLineup(JSON.stringify([{ id: A }, { id: B }, { id: A }]));
    expect(r).toEqual({ ok: true, lineup: [{ id: A }, { id: B }] });
  });

  it("refuses an empty lineup, more than 20 bands, bad names and broken input", () => {
    expect(parseLineup("[]")).toEqual({ ok: false, error: "Escolha pelo menos uma banda" });
    const many = Array.from({ length: 21 }, (_, i) => ({ name: `B${i}` }));
    expect(parseLineup(JSON.stringify(many))).toEqual({
      ok: false,
      error: "Máximo de 20 bandas por show",
    });
    expect(parseLineup(JSON.stringify([{ name: "x".repeat(81) }])).ok).toBe(false);
    expect(parseLineup(JSON.stringify([{ id: "not-a-uuid" }])).ok).toBe(false);
    expect(parseLineup("{oops").ok).toBe(false);
  });
});
