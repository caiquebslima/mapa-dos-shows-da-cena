/** The venue and band pickers list matches only from this many typed letters: hundreds of names at
 * once were slow to scroll and to render on phones. */
export const MIN_SEARCH_LETTERS = 3;

/** Shown in a picker's list until enough letters are typed. */
export function SearchHint() {
  return (
    <p className="px-2 py-4 text-center text-sm text-muted-foreground">
      Digite pelo menos {MIN_SEARCH_LETTERS} letras para buscar.
    </p>
  );
}
