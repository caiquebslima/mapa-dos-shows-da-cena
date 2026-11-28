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
});
