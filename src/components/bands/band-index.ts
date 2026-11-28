import { dayKey } from "@/lib/dates";
import { searchKey } from "@/lib/text";

export type IndexBand = { slug: string; name: string; aliases: string[] };
type ShowLike = {
  id: string;
  starts_at: string;
  canceled_at: string | null;
  bands: { slug: string }[];
};

/** "A"–"Z" from the first letter, ignoring accents, case and leading punctuation; "#" for digits/other. */
export function initialOf(name: string): string {
  const first = searchKey(name).match(/[a-z0-9]/)?.[0];
  return first && /[a-z]/.test(first) ? first.toUpperCase() : "#";
}

/** Bands grouped by initial, A–Z then "#", each group in accent-insensitive order. */
export function groupByInitial<B extends IndexBand>(bands: B[]): { letter: string; bands: B[] }[] {
  const groups = new Map<string, B[]>();
  for (const b of bands) {
    const letter = initialOf(b.name);
    groups.set(letter, [...(groups.get(letter) ?? []), b]);
  }
  return [...groups]
    .sort(([a], [b]) => (a === "#" ? 1 : b === "#" ? -1 : a.localeCompare(b)))
    .map(([letter, list]) => ({
      letter,
      bands: list.sort((a, b) => searchKey(a.name).localeCompare(searchKey(b.name))),
    }));
}

/** Each band's first non-canceled show on or after `today` (São Paulo day key), by band slug. */
export function nextShowByBand<S extends ShowLike>(shows: S[], today: string): Record<string, S> {
  const next: Record<string, S> = {};
  const upcoming = shows
    .filter((s) => !s.canceled_at && dayKey(new Date(s.starts_at)) >= today)
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  for (const s of upcoming) for (const b of s.bands) next[b.slug] ??= s;
  return next;
}
