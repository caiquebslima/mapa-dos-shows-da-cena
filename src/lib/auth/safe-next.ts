/** Where to go after login: only same-site paths, never another origin (open-redirect guard). */
export function safeNext(next: string | null): string {
  if (!next || !next.startsWith("/")) return "/admin";
  // Parse like the browser/URL API would (it strips tabs/newlines, treats "\\" as "/"), then compare origins.
  const base = new URL("https://placeholder.invalid");
  const url = new URL(next, base);
  return url.origin === base.origin ? url.pathname + url.search + url.hash : "/admin";
}
