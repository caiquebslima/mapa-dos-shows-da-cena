import { parse } from "csv-parse/sync";
import { regionFor } from "@/lib/regions";
import { cleanUrl, normalizeName } from "@/lib/text";

export type BandSeed = {
  name: string;
  founded_year: number | null;
  instagram: string | null;
  listen_url: string | null;
  spotify_id: string | null;
};

export type VenueSeed = {
  name: string;
  region: string | null;
  city: string | null;
  state: "SP";
  instagram: string | null;
};

const SPOTIFY_ARTIST = /open\.spotify\.com\/(?:[a-z-]+\/)?artist\/([A-Za-z0-9]+)/;

/** Parses "Nova cena BR - SP.csv": bands in columns 0-4 (column 1, Estilo, is ignored), venues in 7-9. */
export function parseNovaCena(csv: string): { bands: BandSeed[]; venues: VenueSeed[] } {
  const rows: string[][] = parse(csv, {
    bom: true,
    relax_column_count: true,
    skip_empty_lines: true,
  });
  const bands: BandSeed[] = [];
  const venues: VenueSeed[] = [];
  for (const row of rows.slice(1)) {
    const cell = (i: number) => (row[i] ?? "").trim();
    if (cell(0)) {
      const listen = cleanUrl(cell(3));
      const year = Number.parseInt(cell(2), 10);
      bands.push({
        name: normalizeName(cell(0)),
        founded_year: Number.isFinite(year) ? year : null,
        instagram: cleanUrl(cell(4)),
        listen_url: listen,
        spotify_id: listen?.match(SPOTIFY_ARTIST)?.[1] ?? null,
      });
    }
    if (cell(7)) {
      const place = regionFor(cell(8));
      venues.push({
        name: normalizeName(cell(7)),
        region: place?.region ?? null,
        city: place?.city ?? null,
        state: "SP",
        instagram: cleanUrl(cell(9)),
      });
    }
  }
  return { bands, venues };
}
