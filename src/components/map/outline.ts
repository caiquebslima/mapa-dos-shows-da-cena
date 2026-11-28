// "Is this point in São Paulo state?", against the state's border (state-outline.json: the map's
// arcs that have a city on one side only, as flat [x0, y0, x1, y1, …] lists in map units).

type Point = { x: number; y: number };

/** Even-odd ray test over the border's segments. They needn't be joined into one ring: every closed
 * border (mainland and islands) is crossed an odd number of times from a point inside it. */
export function insideState({ x, y }: Point, arcs: number[][]): boolean {
  let inside = false;
  for (const p of arcs)
    for (let i = 2; i < p.length; i += 2) {
      const [x1, y1, x2, y2] = [p[i - 2], p[i - 1], p[i], p[i + 1]];
      if (y1 > y !== y2 > y && x < x1 + ((y - y1) * (x2 - x1)) / (y2 - y1)) inside = !inside;
    }
  return inside;
}
