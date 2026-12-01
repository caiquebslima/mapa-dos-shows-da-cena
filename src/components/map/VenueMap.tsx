"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { LocateFixedIcon } from "lucide-react";
import type { PublicShow, PublicVenue } from "@/lib/db/queries";
import { useIsDesktop } from "@/lib/hooks/useIsDesktop";
import dynamic from "next/dynamic";
import { PEEK_FRACTION } from "@/components/venue/sheet";
import { MAPS, PX_PER_UNIT } from "@/components/map/cities";
import { STATES, type Uf } from "@/lib/states";
import { setQueryParams } from "@/lib/url";
import { track } from "@/lib/analytics";
import type { Point } from "./landmarks";
import { proximityTour, stepTour } from "./tour";
import { useLocate } from "./useLocate";
import { useMouseDrag } from "./useMouseDrag";
import { usePinchZoom } from "./usePinchZoom";
import { canvasOrigin } from "./viewport";
import { clampZoom, MAX_ZOOM, MIN_ZOOM, START_ZOOM, zoomScroll } from "./zoom";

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

  // Every way a venue opens (pin, agenda card, "‹ ›", a shared ?venue= link) goes through the URL.
  useEffect(() => {
    if (selectedSlug) track("venue_opened", { venue: selectedSlug, uf });
  }, [selectedSlug, uf]);

  const select = useCallback((slug: string | null) => setQueryParams({ venue: slug }), []);

  const viewportRef = useRef<HTMLDivElement>(null);

  const { onPointerDown, onPointerMove, endDrag, onClickCapture } = useMouseDrag();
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

  const { locate, locating, locateNote } = useLocate(uf, centerOn);
  usePinchZoom(viewportRef, zoomRef, zoom, setZoom);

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
          {STATES[uf].locate && (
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
          inDrawer={background}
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
