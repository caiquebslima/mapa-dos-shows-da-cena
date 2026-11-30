import { describe, expect, it } from "vitest";
import { cleanUrl, normalizeName, rankByName, searchKey, toSlug } from "@/lib/text";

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
    expect(cleanUrl("https://www.instagram.com/banda/?igsh=MXZ1&utm_source=qr")).toBe(
      "https://www.instagram.com/banda/",
    );
    expect(
      cleanUrl("https://www.sympla.com.br/evento/x/123?gclid=a&gbraid=b&wbraid=c&ttclid=d"),
    ).toBe("https://www.sympla.com.br/evento/x/123");
    expect(cleanUrl("https://site.com/?mc_cid=1&mc_eid=2&_gl=3&_ga=4")).toBe("https://site.com/");
  });
  it("removes the share id (si) on Spotify and YouTube only", () => {
    expect(cleanUrl("https://open.spotify.com/artist/1?si=2&igshid=3")).toBe(
      "https://open.spotify.com/artist/1",
    );
    expect(cleanUrl("https://youtu.be/abc?si=xyz")).toBe("https://youtu.be/abc");
    expect(cleanUrl("https://www.youtube.com/watch?v=abc&si=xyz")).toBe(
      "https://www.youtube.com/watch?v=abc",
    );
    expect(cleanUrl("https://ingressos.com/show?si=7")).toBe("https://ingressos.com/show?si=7");
  });
  it("drops the #fragment on Instagram and Spotify, keeps it elsewhere", () => {
    expect(cleanUrl("https://open.spotify.com/artist/1#top")).toBe(
      "https://open.spotify.com/artist/1",
    );
    expect(cleanUrl("https://instagram.com/banda#x")).toBe("https://instagram.com/banda");
    expect(cleanUrl("https://ingressos.com/show#sessao-2")).toBe(
      "https://ingressos.com/show#sessao-2",
    );
  });
  it("keeps the params a link needs", () => {
    expect(cleanUrl("https://shotgun.live/events/x?date=2026-12-04&utm_medium=ig")).toBe(
      "https://shotgun.live/events/x?date=2026-12-04",
    );
  });
  it("rejects non-http urls", () => {
    expect(cleanUrl("javascript:alert(1)")).toBeNull();
    expect(cleanUrl("not a url")).toBeNull();
  });
});

describe("rankByName", () => {
  const names = [
    "Casa Rockambole",
    "Rock na Casa",
    "Bar do Rock",
    "Associação Cultural Cecília",
    "Cecília",
    "Casa de Francisca",
    "Lote Casa",
  ].map((name) => ({ name }));
  const ranked = (q: string, limit?: number) =>
    rankByName(names, q, (x) => x.name, limit).map((x) => x.name);

  it("puts the exact name first, then names that start with the query", () => {
    expect(ranked("cecilia")).toEqual(["Cecília", "Associação Cultural Cecília"]);
    expect(ranked("casa")).toEqual([
      "Casa de Francisca",
      "Casa Rockambole",
      "Lote Casa",
      "Rock na Casa",
    ]);
  });

  it("matches word starts in any order, ignoring accents and case", () => {
    expect(ranked("rock casa")).toEqual(["Casa Rockambole", "Rock na Casa"]);
  });

  it("matches inside a word only after word-start matches", () => {
    expect(ranked("ambole")).toEqual(["Casa Rockambole"]);
    expect(ranked("ock")).toEqual(["Bar do Rock", "Casa Rockambole", "Rock na Casa"]);
  });

  it("ignores punctuation, and returns nothing for an empty query", () => {
    expect(ranked("casa, rock!")).toEqual(["Casa Rockambole", "Rock na Casa"]);
    expect(ranked("  ")).toEqual([]);
  });

  it("keeps at most `limit` results", () => {
    expect(ranked("casa", 2)).toEqual(["Casa de Francisca", "Casa Rockambole"]);
  });
});
