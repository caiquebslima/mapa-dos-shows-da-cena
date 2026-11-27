"use client";

import { useCallback, useEffect, useRef, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import type { PublicShow, PublicVenue } from "@/lib/db/queries";
import { useIsDesktop } from "@/lib/hooks/useIsDesktop";
import dynamic from "next/dynamic";
import { PEEK_PX } from "@/components/venue/sheet";
import { VIEWBOX } from "@/components/map/regions";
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
  /** The map art (a server component), drawn under the pins. */
  children: ReactNode;
};

const showsLabel = (n: number) => (n === 0 ? "nenhum show" : n === 1 ? "1 show" : `${n} shows`);

/** Map pins over the illustration, plus the panel of the venue selected in `?venue=`. */
export function VenueMap({ venues, shows, highlightedVenueIds = [], children }: Props) {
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

  // Mobile: keep the selected pin visible above the peeking sheet.
  useEffect(() => {
    if (!selected || isDesktop) return;
    const pin = pinRefs.current.get(selected.id);
    if (!pin) return;
    const limit = window.innerHeight - PEEK_PX - 16;
    const r = pin.getBoundingClientRect();
    if (r.bottom > limit) window.scrollBy({ top: r.bottom - limit });
    else if (r.top < 0) window.scrollBy({ top: r.top - 16 });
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
      <div className="map-canvas">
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
                  "--gap": Number.isFinite(nearest.get(v.id)) ? nearest.get(v.id) : 44,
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
