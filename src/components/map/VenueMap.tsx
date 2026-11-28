"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { LocateFixedIcon } from "lucide-react";
import type { PublicShow, PublicVenue } from "@/lib/db/queries";
import { useIsDesktop } from "@/lib/hooks/useIsDesktop";
import dynamic from "next/dynamic";
import { PEEK_FRACTION } from "@/components/venue/sheet";
import { MAPS, PX_PER_UNIT, type Uf } from "@/components/map/cities";
import { setQueryParams } from "@/lib/url";
import { latLngToMapUnits, type Point } from "./landmarks";
import { proximityTour, stepTour } from "./tour";
import { clampZoom, MAX_ZOOM, zoomScroll } from "./zoom";

// Loaded on first use: the drawer is ~45 KB gzipped and only needed after a tap (or a ?venue= link).
const VenuePanel = dynamic(
  () => import("@/components/venue/VenuePanel").then((m) => m.VenuePanel),
  {
    ssr: false,
  },
);

type Props = {
  /** Which state's map (the venues are that state's). */
  uf: Uf;
  venues: PublicVenue[];
  shows: PublicShow[];
  /** Venues to show in the active state without being selected (date or band highlight). */
  highlightedVenueIds?: string[];
  /** Fill the whole page behind everything (home); otherwise a framed, scrollable map. */
  background?: boolean;
  /** The map art (a server component), drawn under the pins. */
  children: ReactNode;
  /** A click on the map itself (not a pin, not the end of a drag); the selected venue closes too. */
  onMapClick?: () => void;
};

const START_ZOOM = 1.5;
// The whole state is ~9300px wide at zoom 1, so zooming out far enough shows all of it.
const MIN_ZOOM = 0.12;

// "Perto de mim": zoom on arrival, closer in Greater SP (venues a few px apart) than in the interior.
const NEAR_CAPITAL_UNITS = 60;
const LOCATE_ZOOM = { capital: 3, interior: 1 };
const LOCATE_NOTE = {
  /** Capital-only maps (Rio, Paraná) count "outside the capital" instead of the state. */
  outside: (uf: Uf) =>
    uf === "sp"
      ? "Você está fora de SP: mostrando a capital."
      : `Você está fora de ${MAPS[uf].capital.name}: mostrando a capital.`,
  failed: "Não deu para saber onde você está: mostrando a capital.",
};

/** Where the map canvas starts inside the viewport's scroll area (after the pan room around it). */
function canvasOrigin(vp: HTMLElement): { x: number; y: number } {
  const c = (vp.firstElementChild as HTMLElement).getBoundingClientRect();
  const v = vp.getBoundingClientRect();
  return {
    x: c.left - v.left - vp.clientLeft + vp.scrollLeft,
    y: c.top - v.top - vp.clientTop + vp.scrollTop,
  };
}

const showsLabel = (n: number) => (n === 0 ? "nenhum show" : n === 1 ? "1 show" : `${n} shows`);

/** Map pins over the illustration, plus the panel of the venue selected in `?venue=`. */
export function VenueMap({
  uf,
  venues,
  shows,
  highlightedVenueIds = [],
  background = false,
  children,
  onMapClick,
}: Props) {
  const map = MAPS[uf];
  const { viewbox: VIEWBOX, capital: CAPITAL, widthPx: MAP_WIDTH_PX } = map;
  const params = useSearchParams();
  const selectedSlug = params.get("venue");
  const selected = venues.find((v) => v.slug === selectedSlug) ?? null;
  const isDesktop = useIsDesktop();
  const pinRefs = useRef(new Map<string, HTMLButtonElement>());

  // Counted from data only (not the clock) so server and client render the same labels.
  const countByVenue = new Map<string, number>();
  for (const s of shows)
    if (!s.canceled_at) countByVenue.set(s.venue_id, (countByVenue.get(s.venue_id) ?? 0) + 1);

  const select = useCallback((slug: string | null) => setQueryParams({ venue: slug }), []);

  const viewportRef = useRef<HTMLDivElement>(null);

  // Mouse drag pans the map (touch already scrolls it natively). A press that moves less than a few
  // px is still a click, so pins and the map-click below keep working.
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
  const onClick = (e: React.MouseEvent) => {
    if ((e.target as Element).closest("[data-pin]")) return;
    if (selected) select(null);
    onMapClick?.();
  };

  // Map zoom (only the map scales; the header and drawer don't). Starts at 150%.
  const [zoom, setZoom] = useState(START_ZOOM);
  const zoomRef = useRef(START_ZOOM); // latest zoom for event handlers; updated together with the state

  /** Sets the zoom keeping the map point under (clientX, clientY) in place (default: the viewport's center). */
  const zoomTo = useCallback((next: number, clientX?: number, clientY?: number) => {
    const vp = viewportRef.current;
    if (!vp) return;
    const z = clampZoom(next, MIN_ZOOM, MAX_ZOOM);
    const box = vp.getBoundingClientRect();
    const anchor = {
      x: (clientX ?? box.left + box.width / 2) - box.left,
      y: (clientY ?? box.top + box.height / 2) - box.top,
    };
    const scroll = { left: vp.scrollLeft, top: vp.scrollTop };
    const { left, top } = zoomScroll(scroll, anchor, anchor, z / zoomRef.current, canvasOrigin(vp));
    zoomRef.current = z;
    setZoom(z);
    requestAnimationFrame(() => vp.scrollTo({ left, top }));
  }, []);

  /** Zooms to `z` with map point `p` (map units) in the middle of the viewport. */
  const centerOn = useCallback((p: Point, z: number) => {
    const vp = viewportRef.current;
    if (!vp) return;
    zoomRef.current = z;
    setZoom(z);
    const px = PX_PER_UNIT * z;
    const o = canvasOrigin(vp); // the pan room around the map doesn't change with the zoom
    requestAnimationFrame(() =>
      vp.scrollTo({
        left: o.x + p.x * px - vp.clientWidth / 2,
        top: o.y + p.y * px - vp.clientHeight / 2,
      }),
    );
  }, []);

  // "Perto de mim": the browser's location, only when tapped, never sent anywhere. Outside São Paulo
  // state, refused or too slow: back to the capital. The state's border (~14 KB) loads on the first tap.
  const [locating, setLocating] = useState(false);
  const [locateNote, setLocateNote] = useState("");
  useEffect(() => {
    if (!locateNote) return;
    const t = setTimeout(() => setLocateNote(""), 6000);
    return () => clearTimeout(t);
  }, [locateNote]);
  const locate = () => {
    if (locating) return;
    const fallback = (note: string) => {
      setLocateNote(note);
      centerOn({ x: CAPITAL.cx, y: CAPITAL.cy }, START_ZOOM);
    };
    if (!("geolocation" in navigator)) return fallback(LOCATE_NOTE.failed);
    setLocating(true);
    setLocateNote("");
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        const [{ insideState }, outline] = await Promise.all([
          import("./outline"),
          import(`./states/${uf}/state-outline.json`).then((m) => m.default as number[][]),
        ]);
        setLocating(false);
        const p = latLngToMapUnits(coords.latitude, coords.longitude, map);
        if (!insideState(p, outline)) return fallback(LOCATE_NOTE.outside(uf));
        const near = Math.hypot(p.x - CAPITAL.cx, p.y - CAPITAL.cy) < NEAR_CAPITAL_UNITS;
        centerOn(p, near ? LOCATE_ZOOM.capital : LOCATE_ZOOM.interior);
      },
      () => {
        setLocating(false);
        fallback(LOCATE_NOTE.failed);
      },
      { enableHighAccuracy: false, timeout: 5000, maximumAge: 10 * 60_000 },
    );
  };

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
  }, []);

  // After a pinch: the canvas now has its new size; drop the temporary transform and scroll, before paint.
  useLayoutEffect(() => {
    const target = pendingScroll.current;
    if (!target) return;
    pendingScroll.current = null;
    finishPinch.current?.(target);
  }, [zoom]);

  // Desktop trackpad pinch and Ctrl+scroll arrive as ctrl+wheel: zoom the map instead of the page, so the
  // page (and the drawer) never get pushed off screen. Only for the full-page map.
  useEffect(() => {
    if (!background) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      zoomTo(zoomRef.current * Math.exp(-e.deltaY * 0.01), e.clientX, e.clientY);
    };
    window.addEventListener("wheel", onWheel, { passive: false });
    return () => window.removeEventListener("wheel", onWheel);
  }, [background, zoomTo]);

  // Open centered on the capital, where most venues are. A map smaller than the screen at the start
  // zoom (Curitiba on a desktop) is zoomed to fill 90% of it instead of sitting small in a corner;
  // the CSS centers it while it's still smaller than the screen.
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const fit =
      0.9 * Math.min(vp.clientWidth / MAP_WIDTH_PX, vp.clientHeight / (VIEWBOX.h * PX_PER_UNIT));
    centerOn(
      { x: CAPITAL.cx, y: CAPITAL.cy },
      clampZoom(Math.max(START_ZOOM, fit), MIN_ZOOM, MAX_ZOOM),
    );
  }, [CAPITAL.cx, CAPITAL.cy, VIEWBOX.h, MAP_WIDTH_PX, centerOn]);

  // Center the selected pin in the part of the map you can see: below the header, above the peeking
  // sheet (mobile), left of the drawer (desktop home, where the venue card opens in the drawer).
  useEffect(() => {
    const vp = viewportRef.current;
    const pin = selected ? pinRefs.current.get(selected.id) : undefined;
    if (!vp || !pin || isDesktop === null) return;
    const sheet = isDesktop ? 0 : window.innerHeight * PEEK_FRACTION + 16;
    const drawer = background && isDesktop ? Math.min(420, window.innerWidth - 72) : 0;
    const header = background ? (document.querySelector(".site-header")?.clientHeight ?? 0) : 0;
    // First bring the viewport itself on screen above the sheet, then the pin inside it.
    const vpRect = vp.getBoundingClientRect();
    const screenBottom = window.innerHeight - sheet;
    if (vpRect.top < 0 || vpRect.top > screenBottom - 120) window.scrollBy({ top: vpRect.top - 8 });
    const box = vp.getBoundingClientRect();
    const visible = {
      left: box.left,
      right: Math.min(box.right, window.innerWidth - drawer),
      top: Math.max(box.top, header),
      bottom: Math.min(box.bottom, screenBottom),
    };
    const r = pin.getBoundingClientRect();
    const smooth = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    vp.scrollBy({
      left: r.left + r.width / 2 - (visible.left + visible.right) / 2,
      top: r.top + r.height / 2 - (visible.top + visible.bottom) / 2,
      behavior: smooth ? "smooth" : "auto",
    });
  }, [selected, isDesktop, background]);

  const closePanel = useCallback(() => {
    if (!selected) return;
    select(null);
    pinRefs.current.get(selected.id)?.focus();
  }, [selected, select]);

  const highlighted = new Set(highlightedVenueIds);
  const placed = venues.filter((v) => v.map_x !== null && v.map_y !== null);
  // "‹ ›" in the venue sheet walk the map's venues nearest-first (tour.ts).
  const tour = proximityTour(
    placed.map((v) => ({
      id: v.slug,
      x: (v.map_x! / 100) * VIEWBOX.w,
      y: (v.map_y! / 100) * VIEWBOX.h,
    })),
  );
  const nameOf = (slug: string | null) => venues.find((v) => v.slug === slug)?.name ?? null;

  // Tap area = distance to the nearest pin (map units = px on a 360px-wide map), so neighbors' areas meet
  // halfway and never overlap; CSS clamps it to 24–44px.
  const nearest = new Map(
    placed.map((v) => [
      v.id,
      Math.min(
        Infinity,
        ...placed
          .filter((o) => o.id !== v.id)
          .map((o) =>
            Math.hypot(
              ((o.map_x! - v.map_x!) / 100) * VIEWBOX.w,
              ((o.map_y! - v.map_y!) / 100) * VIEWBOX.h,
            ),
          ),
      ),
    ]),
  );

  return (
    <div className={`venue-map${selected && !isDesktop ? " sheet-open" : ""}`}>
      {/* Pointer handlers only add mouse panning and click-to-close (Esc does that from the keyboard). */}
      <div
        className={`map-viewport${background ? " map-background" : ""}`}
        ref={viewportRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onClickCapture={onClickCapture}
        onClick={onClick}
      >
        <div
          className="map-canvas"
          // Zoomed out: neighborhood names hide, then (very far) the names of cities with no shows.
          data-far={zoom < 1 ? "" : undefined}
          data-very-far={zoom < 0.5 ? "" : undefined}
          style={
            {
              width: MAP_WIDTH_PX * zoom,
              // One screen px in SVG user units (map units), so map labels keep their size at any zoom.
              "--u": `${1 / (PX_PER_UNIT * zoom)}px`,
            } as React.CSSProperties
          }
        >
          {children}
          {placed.map((v) => {
            const n = countByVenue.get(v.id) ?? 0;
            const active = v.id === selected?.id || highlighted.has(v.id);
            return (
              <button
                key={v.id}
                type="button"
                ref={(el) => {
                  if (el) pinRefs.current.set(v.id, el);
                  else pinRefs.current.delete(v.id);
                }}
                className="pin"
                data-pin
                data-active={active ? "" : undefined}
                data-empty={n === 0 ? "" : undefined}
                style={
                  {
                    left: `${v.map_x}%`,
                    top: `${v.map_y}%`,
                    // Whole px: Math.hypot's last digits differ between the server and the
                    // browser, and the unrounded number made React report a hydration mismatch.
                    "--gap": Number.isFinite(nearest.get(v.id))
                      ? Math.round(nearest.get(v.id)! * PX_PER_UNIT * zoom)
                      : 44,
                  } as React.CSSProperties
                }
                aria-label={`${v.name}, ${showsLabel(n)}`}
                aria-pressed={v.id === selected?.id}
                onClick={() => select(v.slug)}
              >
                <span className="pin-dot" data-dot aria-hidden="true" />
              </button>
            );
          })}
        </div>
      </div>
      {background && (
        <div className="zoom-controls" role="group" aria-label="Controles do mapa">
          {locateNote && (
            <p className="locate-note" role="status">
              {locateNote}
            </p>
          )}
          {/* São Paulo only for now: Rio and Paraná's maps are just their capital. */}
          {uf === "sp" && (
            <button
              type="button"
              className="icon-button"
              onClick={locate}
              aria-label="Perto de mim"
              aria-busy={locating}
              title="Perto de mim"
            >
              <LocateFixedIcon
                aria-hidden
                className={locating ? "size-5 animate-pulse" : "size-5"}
              />
            </button>
          )}
          <button
            type="button"
            className="icon-button"
            onClick={() => zoomTo(zoom * 1.25)}
            aria-label="Aproximar mapa"
          >
            +
          </button>
          <button
            type="button"
            className="icon-button"
            onClick={() => zoomTo(zoom / 1.25)}
            aria-label="Afastar mapa"
          >
            −
          </button>
        </div>
      )}
      {selected && (
        <VenuePanel
          key={String(isDesktop)}
          venue={selected}
          shows={shows.filter((s) => s.venue_id === selected.id)}
          onClose={closePanel}
          returnFocusTo={() => pinRefs.current.get(selected.id) ?? null}
          steps={{
            prev: nameOf(stepTour(tour, selected.slug, -1)),
            next: nameOf(stepTour(tour, selected.slug, 1)),
            go: (dir) => select(stepTour(tour, selected.slug, dir)),
          }}
        />
      )}
    </div>
  );
}
