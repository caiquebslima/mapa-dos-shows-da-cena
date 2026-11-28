/** Escape pressed outside any open dropdown or popover (Radix closes those itself on Escape):
 * popovers sit in a popper wrapper; selects render a listbox. */
export const isPageEscape = (e: KeyboardEvent) =>
  e.key === "Escape" &&
  !(
    e.target instanceof Element &&
    e.target.closest('[data-radix-popper-content-wrapper], [role="listbox"]')
  );
