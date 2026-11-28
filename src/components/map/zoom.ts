// Map zoom maths, shared by the buttons, the trackpad (ctrl+wheel) and two-finger pinch.

/** Closest the map zooms in (4 × its base size). */
export const MAX_ZOOM = 4;
/** The map opens at 150%. */
export const START_ZOOM = 1.5;
/** The whole state is ~9300px wide at zoom 1, so zooming out far enough shows all of it. */
export const MIN_ZOOM = 0.12;

export const clampZoom = (z: number, min: number, max: number) => Math.min(max, Math.max(min, z));

type Point = { x: number; y: number };
type Scroll = { left: number; top: number };

/** Scroll position after zooming by `ratio` so that the map point under `from` (px from the
 * viewport's top-left) ends up under `to`. `from` = `to` keeps it in place; a pinch that also moved
 * the fingers passes where they started and where they ended. `origin`: where the map starts in the
 * scroll area (the pan room around it), which doesn't scale. */
export function zoomScroll(
  scroll: Scroll,
  from: Point,
  to: Point,
  ratio: number,
  origin: Point = { x: 0, y: 0 },
): Scroll {
  return {
    left: (scroll.left + from.x - origin.x) * ratio + origin.x - to.x,
    top: (scroll.top + from.y - origin.y) * ratio + origin.y - to.y,
  };
}
