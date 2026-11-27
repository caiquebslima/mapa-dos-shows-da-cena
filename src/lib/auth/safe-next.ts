/** Where to go after login: only same-site paths, never another origin (open-redirect guard). */
export function safeNext(next: string | null): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\"))
    return "/admin";
  return next;
}
