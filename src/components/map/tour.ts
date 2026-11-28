// The order the "‹ ›" buttons of the venue sheet walk through: each step goes to the nearest venue
// not visited yet, so neighbors on the map are neighbors in the walk.

type Point = { id: string; x: number; y: number };

/** Ids in walking order: from the westmost point, always on to the nearest unvisited one (ties by
 * id), so the same points always give the same order. */
export function proximityTour(points: Point[]): string[] {
  const left = [...points].sort((a, b) => a.x - b.x || a.id.localeCompare(b.id));
  const order: string[] = [];
  let at = left.shift();
  while (at) {
    order.push(at.id);
    const here = at;
    let [best, bestD] = [-1, Infinity];
    left.forEach((p, i) => {
      const d = Math.hypot(p.x - here.x, p.y - here.y);
      if (d < bestD || (d === bestD && p.id < left[best].id)) [best, bestD] = [i, d];
    });
    at = best < 0 ? undefined : left.splice(best, 1)[0];
  }
  return order;
}

/** The id one step forward (1) or back (-1) from `id`, wrapping at the ends; null when there's
 * nowhere to go. */
export function stepTour(tour: string[], id: string, dir: 1 | -1): string | null {
  const i = tour.indexOf(id);
  if (i < 0 || tour.length < 2) return null;
  return tour[(i + dir + tour.length) % tour.length];
}
