// Name handling for bands and venues: stored names keep accents; slugs and search keys don't.

const stripMarks = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "");

/** NFC, trimmed, inner whitespace collapsed. Use before storing any name. */
export function normalizeName(s: string): string {
  return s.normalize("NFC").trim().replace(/\s+/g, " ");
}

/** ASCII URL slug: "Zagüaraz" -> "zaguaraz", "A Porta Maldita" -> "a-porta-maldita". */
export function toSlug(s: string): string {
  return stripMarks(s)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Accent- and case-insensitive key for matching names. Keeps single spaces between words. */
export function searchKey(s: string): string {
  return stripMarks(s).toLowerCase().trim().replace(/\s+/g, " ");
}

// Params that only say who shared a link or which ad/email it came from; links work without them.
// Anything else stays: ticket links can need theirs (event or session ids).
const TRACKING = /^(fbclid|igshid|igsh|gclid|gbraid|wbraid|ttclid|mc_cid|mc_eid|_gl|_ga|utm_.+)$/i;
/** Sites where `si` is a share id (on others it may mean something). */
const SHARE_ID_HOSTS = ["spotify.com", "spotify.link", "youtube.com", "youtu.be"];
/** Sites where a #fragment never matters for a profile or artist link. */
const NO_FRAGMENT_HOSTS = ["instagram.com", "spotify.com", "spotify.link"];
const onHost = (host: string, list: string[]) =>
  list.some((h) => host === h || host.endsWith(`.${h}`));

/** Drops characters nobody types on purpose: control characters (except tab and line breaks, which
 * normalizeName collapses), zero-width ones, and the invisible marks that flip text direction (used
 * to disguise text). For free text from visitors, before any other check. */
export function stripInvisible(text: string): string {
  return text.replace(
    /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g,
    "",
  );
}

/** Returns the URL without tracking params (and, on Instagram/Spotify, without #fragment), or null
 * if it isn't an http(s) URL. */
export function cleanUrl(url: string): string | null {
  let u: URL;
  try {
    u = new URL(url.trim());
  } catch {
    return null;
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") return null;
  const shareId = onHost(u.hostname, SHARE_ID_HOSTS);
  for (const key of [...u.searchParams.keys()])
    if (TRACKING.test(key) || (shareId && key === "si")) u.searchParams.delete(key);
  if (onHost(u.hostname, NO_FRAGMENT_HOSTS)) u.hash = "";
  return u.toString().replace(/\?$/, "").replace(/\?#/, "#");
}

/** True when every word of `query` starts a word of `haystack`, ignoring accents and case ("gurgel
 * rock" matches "Casa Rockambole … Gürgel"; "4/12" doesn't match "14/12"). An empty query matches. */
export function matchesQuery(haystack: string, query: string): boolean {
  const words = searchKey(query).split(" ").filter(Boolean);
  const hay = ` ${searchKey(haystack).replace(/[,.;()!?"]/g, " ")}`;
  return words.every((w) => hay.includes(` ${w}`));
}

/** searchKey with punctuation turned into spaces: "Casa, Rock!" -> "casa rock". */
const matchKey = (s: string) => searchKey(s.replace(/[^\p{L}\p{N}\s]/gu, " "));

/** The items whose name matches `query`, best first: the exact name, then names that start with it,
 * then names where every typed word starts a word, then names that contain it. Ties go
 * alphabetically. At most `limit` results; none for an empty query. */
export function rankByName<T>(
  items: readonly T[],
  query: string,
  nameOf: (item: T) => string,
  limit = Infinity,
): T[] {
  const q = matchKey(query);
  if (!q) return [];
  const words = q.split(" ");
  const tier = (name: string) => {
    const key = matchKey(name);
    if (key === q) return 0;
    if (key.startsWith(q)) return 1;
    if (words.every((w) => ` ${key}`.includes(` ${w}`))) return 2;
    if (key.includes(q)) return 3;
    return -1;
  };
  return items
    .map((item) => ({ item, name: nameOf(item), rank: tier(nameOf(item)) }))
    .filter((x) => x.rank >= 0)
    .sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name, "pt-BR"))
    .slice(0, limit)
    .map((x) => x.item);
}
