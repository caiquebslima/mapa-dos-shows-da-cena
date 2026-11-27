import { describe, expect, it } from "vitest";
import { cleanUrl, normalizeName, searchKey, toSlug } from "@/lib/text";

describe("normalizeName", () => {
  it("composes accents (NFC), trims and collapses whitespace", () => {
    const decomposed = "  Gürgel  ";
    expect(normalizeName(decomposed)).toBe("Gürgel");
    expect(normalizeName(decomposed)).toBe("Gürgel".normalize("NFC"));
    expect(normalizeName("Casa   Rockambole\t Bar")).toBe("Casa Rockambole Bar");
  });
});

describe("toSlug", () => {
  it("strips accents and lowercases", () => {
    expect(toSlug("Zagüaraz")).toBe("zaguaraz");
  });
  it("joins words with hyphens", () => {
    expect(toSlug("A Porta Maldita")).toBe("a-porta-maldita");
    expect(toSlug("Casa 300 Noise")).toBe("casa-300-noise");
  });
  it("drops punctuation", () => {
    expect(toSlug("Bar & Lanches d'Água")).toBe("bar-lanches-d-agua");
  });
  it("returns empty for names without letters or digits", () => {
    expect(toSlug("🎸🎸")).toBe("");
  });
});

describe("searchKey", () => {
  it("ignores accents and case", () => {
    expect(searchKey("GÜRGEL")).toBe(searchKey("gurgel"));
    expect(searchKey("  Casa   Rockambole ")).toBe("casa rockambole");
  });
});

describe("cleanUrl", () => {
  it("removes tracking params", () => {
    expect(cleanUrl("https://linktr.ee/x?fbclid=abc&utm_source=ig")).toBe("https://linktr.ee/x");
    expect(cleanUrl("https://open.spotify.com/artist/1?si=2&igshid=3")).toBe(
      "https://open.spotify.com/artist/1?si=2",
    );
  });
  it("rejects non-http urls", () => {
    expect(cleanUrl("javascript:alert(1)")).toBeNull();
    expect(cleanUrl("not a url")).toBeNull();
  });
});
