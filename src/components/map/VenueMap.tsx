"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import type { PublicShow, PublicVenue } from "@/lib/db/queries";
import { useIsDesktop } from "@/lib/hooks/useIsDesktop";
import dynamic from "next/dynamic";
import { PEEK_FRACTION } from "@/components/venue/sheet";
import { CAPITAL, MAP_WIDTH_PX, PX_PER_UNIT, VIEWBOX } from "@/components/map/cities";
import { setQueryParams } from "@/lib/url";

// Loaded on first use: the drawer is ~45 KB gzipped and only needed after a tap (or a ?venue= link).
const VenuePanel = dynamic(
  () => import("@/components/venue/VenuePanel").then((m) => m.VenuePanel),
  {
    ssr: false,
  },
);

type Props = {
  venues: PublicVenue[];
  shows: PublicShow[];
  /** Venues to show in the active state without being selected (date or band highlight). */
  highlightedVenueIds?: string[];
  /** Fill the whole page behind everything (home); otherwise a framed, scrollable map. */
  background?: boolean;
  /** The map art (a server component), drawn under the pins. */
  children: ReactNode;
};

const START_ZOOM = 1.5;
const MIN_ZOOM = 0.5;
const MAX_ZOOM = 4;

const showsLabel = (n: number) => (n === 0 ? "nenhum show" : n === 1 ? "1 show" : `${n} shows`);

/** Map pins over the illustration, plus the panel of the venue selected in `?venue=`. */
export function VenueMap({
  venues,
  shows,
  highlightedVenueIds = [],
  background = false,
  children,
}: Props) {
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

  // Map zoom (only the map scales; the header and drawer don't). Starts at 150%.
  const [zoom, setZoom] = useState(START_ZOOM);
  const zoomRef = useRef(START_ZOOM); // latest zoom for event handlers; updated together with the state

  /** Sets the zoom keeping the map point under (clientX, clientY) in place (default: the viewport's center). */
  const zoomTo = useCallback((next: number, clientX?: number, clientY?: number) => {
    const vp = viewportRef.current;
    if (!vp) return;
    const z = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, next));
    const box = vp.getBoundingClientRect();
    const ax = (clientX ?? box.left + box.width / 2) - box.left;
    const ay = (clientY ?? box.top + box.height / 2) - box.top;
    const ratio = z / zoomRef.current;
    const [left, top] = [(vp.scrollLeft + ax) * ratio - ax, (vp.scrollTop + ay) * ratio - ay];
    zoomRef.current = z;
    setZoom(z);
    requestAnimationFrame(() => vp.scrollTo({ left, top }));
  }, []);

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

  // The map is wider than the screen: open centered on the capital, where most venues are.
  useEffect(() => {
    const vp = viewportRef.current;
    const canvas = vp?.firstElementChild as HTMLElement | null;
    if (!vp || !canvas) return;
    vp.scrollLeft = (CAPITAL.cx / VIEWBOX.w) * canvas.offsetWidth - vp.clientWidth / 2;
    vp.scrollTop = (CAPITAL.cy / VIEWBOX.h) * canvas.offsetHeight - vp.clientHeight / 2;
  }, []);

  // Keep the selected pin in view: inside the map viewport and, on mobile, above the peeking sheet.
  useEffect(() => {
    const vp = viewportRef.current;
    const pin = selected ? pinRefs.current.get(selected.id) : undefined;
    if (!vp || !pin || isDesktop === null) return;
    const sheet = isDesktop ? 0 : window.innerHeight * PEEK_FRACTION + 16;
    // First bring the viewport itself on screen above the sheet, then the pin inside it.
    const vpRect = vp.getBoundingClientRect();
    const screenBottom = window.innerHeight - sheet;
    if (vpRect.top < 0 || vpRect.top > screenBottom - 120) window.scrollBy({ top: vpRect.top - 8 });
    const box = vp.getBoundingClientRect();
    const visible = {
      left: box.left + 16,
      right: box.right - 16,
      top: box.top + 16,
      bottom: Math.min(box.bottom, screenBottom) - 16,
    };
    const r = pin.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    if (cx < visible.left || cx > visible.right || cy < visible.top || cy > visible.bottom)
      vp.scrollBy({
        left: cx - (visible.left + visible.right) / 2,
        top: cy - (visible.top + visible.bottom) / 2,
      });
  }, [selected, isDesktop]);

  const closePanel = useCallback(() => {
    if (!selected) return;
    select(null);
    pinRefs.current.get(selected.id)?.focus();
  }, [selected, select]);

  const highlighted = new Set(highlightedVenueIds);
  const placed = venues.filter((v) => v.map_x !== null && v.map_y !== null);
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
      <div className={`map-viewport${background ? " map-background" : ""}`} ref={viewportRef}>
        <div
          className="map-canvas"
          style={
            {
              width: MAP_WIDTH_PX * zoom,
              // City names stay 8px on screen at any zoom (SVG user units are map units).
              "--label-size": `${8 / (PX_PER_UNIT * zoom)}px`,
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
                    "--gap": Number.isFinite(nearest.get(v.id))
                      ? nearest.get(v.id)! * PX_PER_UNIT * zoom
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
        <div className="zoom-controls" role="group" aria-label="Zoom do mapa">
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
        />
      )}
    </div>
  );
}
