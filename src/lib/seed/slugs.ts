import { toSlug } from "@/lib/text";

/** Gives each item a unique ASCII slug: repeats get -2, -3…; names without letters/digits become "sem-nome". */
export function assignSlugs<T extends { name: string }>(items: T[]): (T & { slug: string })[] {
  const used = new Map<string, number>();
  return items.map((item) => {
    const base = toSlug(item.name) || "sem-nome";
    const n = (used.get(base) ?? 0) + 1;
    used.set(base, n);
    return { ...item, slug: n > 1 ? `${base}-${n}` : base };
  });
}
