import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { regionFor } from "@/lib/regions";
import { parseNovaCena } from "@/lib/seed/nova-cena";
import { mergeVenueSeeds } from "@/lib/seed/merge";

const header =
  "Bandas,Estilo,Fundação,Links para ouvir,Redes sociais,,,Casas de shows,Região ou cidade,Redes sociais";
const fixture = [
  "﻿" + header,
  "Schlop,Indie rock,2023,https://open.spotify.com/intl-pt/artist/79wIoOmoDYCqSQkBgVtWPw,https://www.instagram.com/schlop.sp/,,,A porta maldita,Zona Oeste,https://www.instagram.com/aportamaldita/",
  'Gürgel,Emo,2025,"https://linktr.ee/gurgelemo?fbclid=PAZ",https://www.instagram.com/gurgelemo/,,,Buxixo,Alto Tietê,https://www.instagram.com/buxixorockbar/',
  "Album Band,Rock,sei lá,https://open.spotify.com/intl-pt/album/5mCJ?si=x,https://www.instagram.com/album/,,,,,",
].join("\r\n");

describe("parseNovaCena", () => {
  const { bands, venues } = parseNovaCena(fixture);

  it("parses a band row", () => {
    expect(bands[0]).toEqual({
      name: "Schlop",
      founded_year: 2023,
      instagram: "https://www.instagram.com/schlop.sp/",
      listen_url: "https://open.spotify.com/intl-pt/artist/79wIoOmoDYCqSQkBgVtWPw",
      spotify_id: "79wIoOmoDYCqSQkBgVtWPw",
    });
  });

  it("strips tracking params and ignores the Estilo column", () => {
    expect(bands[1].listen_url).toBe("https://linktr.ee/gurgelemo");
    expect(Object.keys(bands[1])).not.toContain("style");
    expect(JSON.stringify(bands)).not.toContain("Emo");
  });

  it("only takes Spotify artist ids, not albums; bad years become null", () => {
    expect(bands[2].spotify_id).toBeNull();
    expect(bands[2].founded_year).toBeNull();
  });

  it("parses the venue side table and skips empty venue cells", () => {
    expect(venues).toEqual([
      {
        name: "A porta maldita",
        region: "zona-oeste",
        city: "São Paulo",
        state: "SP",
        instagram: "https://www.instagram.com/aportamaldita/",
      },
      {
        name: "Buxixo",
        region: null,
        city: null,
        state: "SP",
        instagram: "https://www.instagram.com/buxixorockbar/",
      },
    ]);
  });

  it("reads the real file: 260 bands, 93 venues", () => {
    const real = parseNovaCena(readFileSync("assets/Nova cena BR - SP.csv", "utf8"));
    expect(real.bands).toHaveLength(260);
    expect(real.venues).toHaveLength(93);
  });
});

describe("regionFor", () => {
  it("maps capital zones, ignoring case", () => {
    expect(regionFor("Zona oeste")).toEqual({
      region: "zona-oeste",
      city: "São Paulo",
      state: "SP",
    });
    expect(regionFor("Centro")).toEqual({ region: "centro", city: "São Paulo", state: "SP" });
  });
  it("maps neighboring cities to their own region", () => {
    expect(regionFor("Mogi das Cruzes")).toEqual({
      region: "mogi-das-cruzes",
      city: "Mogi das Cruzes",
      state: "SP",
    });
    expect(regionFor("São Bernardo do Campo")?.region).toBe("sao-bernardo-do-campo");
  });
  it("returns null for Alto Tietê (a region, not a city)", () => {
    expect(regionFor("Alto Tietê")).toBeNull();
  });
});

describe("mergeVenueSeeds", () => {
  const v = (name: string, region: string | null = null) => ({
    name,
    region,
    city: null,
    state: "SP" as const,
    instagram: null,
  });
  it("dedupes by accent/case-insensitive name; CSV wins; newsletter-only added", () => {
    const merged = mergeVenueSeeds(
      [v("Fffront", "zona-oeste")],
      [v("FFFRONT"), v("Bolor", "centro")],
    );
    expect(merged).toHaveLength(2);
    expect(merged[0]).toEqual(v("Fffront", "zona-oeste"));
    expect(merged[1].name).toBe("Bolor");
  });
});
