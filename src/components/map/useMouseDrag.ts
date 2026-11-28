"use client";

import { useRef } from "react";

/** Mouse drag pans the map (touch already scrolls it natively). A press that moves less than a few
 * px is still a click, so pins and the map click keep working; the click that ends a drag selects
 * nothing. Returns the viewport's pointer and click-capture handlers. */
export function useMouseDrag() {
  const drag = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const dragged = useRef(false);
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    const vp = e.currentTarget;
    drag.current = { x: e.clientX, y: e.clientY, left: vp.scrollLeft, top: vp.scrollTop };
    dragged.current = false;
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = drag.current;
    if (!start) return;
    const [dx, dy] = [e.clientX - start.x, e.clientY - start.y];
    const vp = e.currentTarget;
    if (!dragged.current) {
      if (Math.hypot(dx, dy) < 5) return;
      dragged.current = true;
      vp.setPointerCapture(e.pointerId);
      vp.dataset.dragging = "";
    }
    vp.scrollLeft = start.left - dx;
    vp.scrollTop = start.top - dy;
  };
  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    drag.current = null;
    delete e.currentTarget.dataset.dragging;
  };
  const onClickCapture = (e: React.MouseEvent) => {
    if (!dragged.current) return;
    // The click that ends a drag selects nothing.
    dragged.current = false;
    e.stopPropagation();
    e.preventDefault();
  };
  return { onPointerDown, onPointerMove, endDrag, onClickCapture };
}
