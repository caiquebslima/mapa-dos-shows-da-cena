export type Theme = "light" | "dark";

/** What a tap on the theme switch saves: the opposite of what's on screen, or null ("follow the
 * phone or computer again") when that opposite is the system's own theme. Saving it anyway would pin
 * the site and stop it following the system's later changes (e.g. dark mode at night). A saved
 * choice is never dropped later just because the system came to match it. */
export function themeAfterToggle(rendered: Theme, system: Theme): Theme | null {
  const target: Theme = rendered === "dark" ? "light" : "dark";
  return target === system ? null : target;
}
