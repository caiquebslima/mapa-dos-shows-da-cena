"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { Agenda } from "@/components/agenda/Agenda";
import { VenueMap } from "@/components/map/VenueMap";
import { dayKey } from "@/lib/dates";
import type { PublicShow, PublicVenue } from "@/lib/db/queries";
import { useIsDesktop } from "@/lib/hooks/useIsDesktop";
import { useToday } from "@/lib/hooks/useToday";
import { setQueryParams } from "@/lib/url";

type Props = { venues: PublicVenue[]; shows: PublicShow[]; today: string; children: ReactNode };

/** Home: the map fills the page; the agenda (and, on desktop, the selected venue) lives in a drawer
 * tucked against the right edge. */
export function HomeView({ venues, shows, today: serverToday, children }: Props) {
  const params = useSearchParams();
  const isDesktop = useIsDesktop();
  const today = useToday(serverToday);
  const date = params.get("date");
  const venueSelected = Boolean(params.get("venue"));
  const [userOpen, setUserOpen] = useState(params.get("view") === "agenda");
  // On desktop the selected venue shows inside the drawer, so selecting one opens it.
  const open = userOpen || (isDesktop === true && venueSelected);
  const headingRef = useRef<HTMLHeadingElement>(null);

  function toggle(next: boolean) {
    setUserOpen(next);
    setQueryParams({ view: next ? "agenda" : null });
    if (!next && isDesktop && venueSelected) setQueryParams({ venue: null });
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !venueSelected && toggle(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  // Venues with a (non-canceled) show on the chosen day light up (desktop, as in the spec).
  const highlighted =
    isDesktop && date
      ? [
          ...new Set(
            shows
              .filter((s) => !s.canceled_at && dayKey(new Date(s.starts_at)) === date)
              .map((s) => s.venue_id),
          ),
        ]
      : [];

  return (
    <>
      <VenueMap venues={venues} shows={shows} highlightedVenueIds={highlighted} background>
        {children}
      </VenueMap>
      <aside
        className="side-drawer"
        data-open={open ? "" : undefined}
        aria-label="Agenda e casa selecionada"
      >
        <button
          type="button"
          className="drawer-tab"
          aria-expanded={open}
          aria-controls="side-drawer-body"
          onClick={() => {
            toggle(!open);
            if (!open) requestAnimationFrame(() => headingRef.current?.focus());
          }}
        >
          <span aria-hidden="true">{open ? "›" : "‹"}</span> {open ? "Fechar" : "Agenda"}
        </button>
        <div id="side-drawer-body" className="drawer-body" hidden={!open}>
          {/* Desktop: the selected venue's panel is rendered here (see VenuePanel). */}
          <div id="venue-slot" />
          <h2 ref={headingRef} tabIndex={-1} className="drawer-title">
            Agenda
          </h2>
          <Agenda shows={shows} venues={venues} today={today} date={date} />
        </div>
      </aside>
    </>
  );
}
