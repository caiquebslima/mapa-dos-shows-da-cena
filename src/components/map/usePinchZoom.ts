"use client";

import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import { canvasOrigin } from "./viewport";
import { clampZoom, MAX_ZOOM, MIN_ZOOM, zoomScroll } from "./zoom";

/** Two-finger pinch on the map viewport. `zoomRef` holds the latest zoom for the touch handlers;
 * `zoom`/`setZoom` are the rendered zoom (see the comment below for how it stays smooth). */
export function usePinchZoom(
  viewportRef: RefObject<HTMLDivElement | null>,
  zoomRef: RefObject<number>,
  zoom: number,
  setZoom: (z: number) => void,
) {
  // Two-finger pinch (phones, tablets). Re-laying out the ~14000px map on every finger move would
  // stutter on slow phones, so while the fingers move the canvas is only scaled with a CSS transform
  // (around the point between them, following them as they drag); when they lift, the real zoom is
  // set and the scroll moved so that point stays under the fingers. CSS touch-action: pan-x pan-y on
  // the viewport keeps the browser from zooming the whole page instead.
  const pendingScroll = useRef<{ left: number; top: number } | null>(null);
  // Set by the touch handlers below: drops the temporary transform and scrolls (see the layout effect).
  const finishPinch = useRef<((target: { left: number; top: number }) => void) | null>(null);
  useEffect(() => {
    const vp = viewportRef.current;
    const canvas = vp?.firstElementChild as HTMLElement | null;
    if (!vp || !canvas) return;
    type Pinch = {
      dist: number;
      from: { x: number; y: number };
      to: { x: number; y: number };
      scroll: { left: number; top: number };
      origin: { x: number; y: number };
      zoom: number;
      ratio: number;
    };
    let pinch: Pinch | null = null;
    const measure = (t: TouchList) => {
      const box = vp.getBoundingClientRect();
      const [a, b] = [t[0], t[1]];
      return {
        dist: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
        mid: {
          x: (a.clientX + b.clientX) / 2 - box.left,
          y: (a.clientY + b.clientY) / 2 - box.top,
        },
      };
    };
    const onStart = (e: TouchEvent) => {
      if (e.touches.length !== 2) return;
      const { dist, mid } = measure(e.touches);
      if (!dist) return;
      const scroll = { left: vp.scrollLeft, top: vp.scrollTop };
      const origin = canvasOrigin(vp); // before the transform below moves the canvas
      pinch = { dist, from: mid, to: mid, scroll, origin, zoom: zoomRef.current, ratio: 1 };
      // Scale around the map point between the fingers (canvas coordinates).
      canvas.style.transformOrigin = `${scroll.left + mid.x - origin.x}px ${scroll.top + mid.y - origin.y}px`;
      canvas.style.willChange = "transform";
    };
    const onMove = (e: TouchEvent) => {
      if (!pinch || e.touches.length !== 2) return;
      e.preventDefault(); // the browser would also scroll; the transform already follows the fingers
      const { dist, mid } = measure(e.touches);
      pinch.ratio = clampZoom(pinch.zoom * (dist / pinch.dist), MIN_ZOOM, MAX_ZOOM) / pinch.zoom;
      pinch.to = mid;
      const [dx, dy] = [mid.x - pinch.from.x, mid.y - pinch.from.y];
      canvas.style.transform = `translate(${dx}px, ${dy}px) scale(${pinch.ratio})`;
    };
    const onEnd = (e: TouchEvent) => {
      if (!pinch || e.touches.length >= 2) return;
      const { zoom: z0, ratio, scroll, origin, from, to } = pinch;
      pinch = null;
      canvas.style.willChange = "";
      if (ratio === 1 && from.x === to.x && from.y === to.y) {
        canvas.style.transform = "";
        return;
      }
      // The transform is removed in the layout effect below, in the same frame as the new size.
      pendingScroll.current = zoomScroll(scroll, from, to, ratio, origin);
      zoomRef.current = z0 * ratio;
      setZoom(z0 * ratio);
    };
    finishPinch.current = (target) => {
      canvas.style.transform = "";
      vp.scrollTo(target);
    };
    // Safari's own pinch events: stop them from zooming the page.
    const stopGesture = (e: Event) => e.preventDefault();
    vp.addEventListener("touchstart", onStart, { passive: true });
    vp.addEventListener("touchmove", onMove, { passive: false });
    vp.addEventListener("touchend", onEnd);
    vp.addEventListener("touchcancel", onEnd);
    vp.addEventListener("gesturestart", stopGesture, { passive: false });
    vp.addEventListener("gesturechange", stopGesture, { passive: false });
    return () => {
      vp.removeEventListener("touchstart", onStart);
      vp.removeEventListener("touchmove", onMove);
      vp.removeEventListener("touchend", onEnd);
      vp.removeEventListener("touchcancel", onEnd);
      vp.removeEventListener("gesturestart", stopGesture);
      vp.removeEventListener("gesturechange", stopGesture);
    };
  }, [viewportRef, zoomRef, setZoom]);

  // After a pinch: the canvas now has its new size; drop the temporary transform and scroll, before paint.
  useLayoutEffect(() => {
    const target = pendingScroll.current;
    if (!target) return;
    pendingScroll.current = null;
    finishPinch.current?.(target);
  }, [zoom]);
}
