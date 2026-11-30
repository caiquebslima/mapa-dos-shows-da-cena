import { useEffect, useState } from "react";

/** The venue and band pickers list matches only from this many typed letters: hundreds of names at
 * once were slow to scroll and to render on phones. */
export const MIN_SEARCH_LETTERS = 3;

/** How many matches a picker lists: the best ones, so the right name is in view without scrolling. */
export const MAX_SUGGESTIONS = 8;

/** `value`, once it has stopped changing for `ms`: the pickers search when typing pauses, not on
 * every key. */
export function useDebounced<T>(value: T, ms = 250): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return settled;
}

/** Shown in a picker's list until enough letters are typed. */
export function SearchHint() {
  return (
    <p className="px-2 py-4 text-center text-sm text-muted-foreground">
      Digite pelo menos {MIN_SEARCH_LETTERS} letras para buscar.
    </p>
  );
}
