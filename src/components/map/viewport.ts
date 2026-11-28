/** Where the map canvas starts inside the viewport's scroll area (after the pan room around it). */
export function canvasOrigin(vp: HTMLElement): { x: number; y: number } {
  const c = (vp.firstElementChild as HTMLElement).getBoundingClientRect();
  const v = vp.getBoundingClientRect();
  return {
    x: c.left - v.left - vp.clientLeft + vp.scrollLeft,
    y: c.top - v.top - vp.clientTop + vp.scrollTop,
  };
}
