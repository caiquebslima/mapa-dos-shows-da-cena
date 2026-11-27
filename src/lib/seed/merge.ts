import { searchKey } from "@/lib/text";
import type { VenueSeed } from "./nova-cena";

/** Union of both venue lists, deduped by accent/case-insensitive name. The CSV entry wins on conflicts. */
export function mergeVenueSeeds(csv: VenueSeed[], newsletter: VenueSeed[]): VenueSeed[] {
  const seen = new Set(csv.map((v) => searchKey(v.name)));
  return [...csv, ...newsletter.filter((v) => !seen.has(searchKey(v.name)))];
}
