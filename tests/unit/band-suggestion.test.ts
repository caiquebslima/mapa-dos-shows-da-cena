import { describe, expect, it } from "vitest";
import { parseBandSuggestion } from "@/lib/submissions/band-suggestion";

const base = { band: "gurgel", turnstileToken: "t" };
const parse = (field: string, value: string) =>
  parseBandSuggestion({ ...base, field, value }, "2026");

describe("parseBandSuggestion", () => {
  it("accepts each kind of correction, cleaned", () => {
    expect(parse("name", "  Gürgel   Emo ")).toEqual({
      ok: true,
      data: { band: "gurgel", field: "name", value: "Gürgel Emo" },
    });
    expect(parse("instagram", "https://www.instagram.com/gurgel/?igshid=abc")).toMatchObject({
      ok: true,
      data: { value: "https://www.instagram.com/gurgel/" },
    });
    expect(
      parse("spotify", "https://open.spotify.com/artist/1C0TtaWCWm1ZKmWviYYa97"),
    ).toMatchObject({
      ok: true,
    });
    expect(parse("founded_year", "2019")).toMatchObject({ ok: true, data: { value: "2019" } });
  });

  it("refuses links to the wrong site and years out of range", () => {
    expect(parse("instagram", "https://evil.example/instagram.com")).toEqual({
      ok: false,
      errors: { value: "Use um link do Instagram (instagram.com/…)" },
    });
    expect(parse("spotify", "javascript:alert(1)")).toMatchObject({ ok: false });
    expect(parse("founded_year", "1800")).toMatchObject({ ok: false });
    expect(parse("founded_year", "2031")).toMatchObject({ ok: false });
    expect(parse("name", "   ")).toMatchObject({ ok: false });
    expect(parse("listen_url", "x")).toMatchObject({ ok: false });
  });

  it("treats the text area as plain text: no markup, no hidden characters, no floods", () => {
    // Invisible direction overrides and zero-width/control characters are dropped.
    expect(parse("name", "Gür\u202Egel\u200B\u0007")).toMatchObject({
      ok: true,
      data: { value: "Gürgel" },
    });
    // Line breaks typed in the text area collapse to one space in a name.
    expect(parse("name", "Gürgel\n\nEmo")).toMatchObject({ data: { value: "Gürgel Emo" } });
    for (const markup of ["<script>alert(1)</script>", "Banda <b>x</b>", "https://x.com/banda"])
      expect(parse("name", markup), markup).toEqual({
        ok: false,
        errors: { value: "Escreva só o nome, sem links nem símbolos < >" },
      });
    expect(parse("name", "a".repeat(5000))).toEqual({
      ok: false,
      errors: { value: "Texto longo demais" },
    });
    // A link pasted with spaces or a line break around it still works.
    expect(parse("instagram", "\n https://www.instagram.com/gurgel/ \n")).toMatchObject({
      ok: true,
    });
  });
});
