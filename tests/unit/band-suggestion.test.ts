import { describe, expect, it } from "vitest";
import { parseBandSuggestion } from "@/lib/submissions/band-suggestion";

const base = { band: "gurgel", turnstileToken: "t" };
const parse = (fields: unknown, value: string) => parseBandSuggestion({ ...base, fields, value });

describe("parseBandSuggestion", () => {
  it("takes one or more topics and free text, trimmed", () => {
    expect(
      parse(["instagram", "spotify"], "  Insta: https://www.instagram.com/gurgel/?igsh=x \n "),
    ).toEqual({
      ok: true,
      data: {
        band: "gurgel",
        fields: ["instagram", "spotify"],
        value: "Insta: https://www.instagram.com/gurgel/?igsh=x",
      },
    });
    // Repeated topics count once; order follows the form.
    expect(parse(["other", "name", "name"], "O nome certo é Gürgel")).toMatchObject({
      data: { fields: ["name", "other"] },
    });
  });

  it("needs at least one known topic and some text", () => {
    expect(parse([], "algo")).toEqual({
      ok: false,
      errors: { fields: "Marque o que está errado ou faltando" },
    });
    expect(parse(["cor favorita"], "algo")).toEqual({
      ok: false,
      errors: { fields: "Marque o que está errado ou faltando" },
    });
    expect(parse(["name"], "  ")).toEqual({
      ok: false,
      errors: { value: "Conte o que corrigir (pelo menos 3 letras)" },
    });
  });

  it("keeps line breaks (at most one blank line) and drops hidden characters", () => {
    expect(parse(["other"], "linha 1\n\n\n\nlinha 2‮​")).toMatchObject({
      data: { value: "linha 1\n\nlinha 2" },
    });
  });

  it("is plain text: no markup, no floods", () => {
    expect(parse(["other"], "<script>alert(1)</script>")).toEqual({
      ok: false,
      errors: { value: "Escreva sem os símbolos < e >" },
    });
    expect(parse(["other"], "a".repeat(1501))).toEqual({
      ok: false,
      errors: { value: "Texto longo demais (máximo 1500)" },
    });
  });
});
