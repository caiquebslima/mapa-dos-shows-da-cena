// Map zoom maths, shared by the buttons, the trackpad (ctrl+wheel) and two-finger pinch.

export const clampZoom = (z: number, min: number, max: number) => Math.min(max, Math.max(min, z));

type Point = { x: number; y: number };
type Scroll = { left: number; top: number };

/** Scroll position after zooming by `ratio` so that the map point under `from` (px from the
 * viewport's top-left) ends up under `to`. `from` = `to` keeps it in place; a pinch that also moved
 * the fingers passes where they started and where they ended. */
export function zoomScroll(scroll: Scroll, from: Point, to: Point, ratio: number): Scroll {
  return {
    left: (scroll.left + from.x) * ratio - to.x,
    top: (scroll.top + from.y) * ratio - to.y,
  };
}
