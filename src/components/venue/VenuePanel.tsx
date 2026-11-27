"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Drawer, DrawerContent, DrawerHandle, DrawerTitle } from "@ui-sdk/react/drawer";
import type { SnapPoint } from "@ui-sdk/react/drawer";
import type { PublicShow, PublicVenue } from "@/lib/db/queries";
import { useIsDesktop } from "@/lib/hooks/useIsDesktop";
import { ShowList } from "./ShowList";
import { PEEK_PX } from "./sheet";

const EXPANDED: SnapPoint = 0.9;

function mapsUrl(v: PublicVenue): string {
  const query =
    v.lat !== null && v.lng !== null
      ? `${v.lat},${v.lng}`
      : (v.address ?? [v.name, v.city, "SP"].filter(Boolean).join(", "));
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

type Props = {
  venue: PublicVenue;
  shows: PublicShow[];
  onClose: () => void;
  returnFocusTo: () => HTMLElement | null;
};

function Details({ venue }: { venue: PublicVenue }) {
  const place = [venue.neighborhood, venue.city].filter(Boolean).join(", ");
  return (
    <>
      {place && <p className="muted">{place}</p>}
      <p className="venue-links">
        {venue.instagram && (
          <a href={venue.instagram} target="_blank" rel="noopener">
            Instagram
          </a>
        )}
        <a href={mapsUrl(venue)} target="_blank" rel="noopener">
          Abrir no Google Maps
        </a>
      </p>
    </>
  );
}

/** The selected venue's info and shows: a side panel on desktop, a two-height bottom sheet on mobile. */
export function VenuePanel({ venue, shows, onClose, returnFocusTo }: Props) {
  const isDesktop = useIsDesktop();
  const [snap, setSnap] = useState<SnapPoint>(PEEK_PX);
  const now = new Date();
  const upcoming = shows.filter((s) => new Date(s.starts_at) >= now);
  const nextShow = upcoming.find((s) => !s.canceled_at);

  // Desktop: Esc closes the panel from anywhere on the page, like closing a place in Google Maps.
  useEffect(() => {
    if (!isDesktop) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [isDesktop, onClose]);

  if (isDesktop === null) return null;
  if (isDesktop) {
    const panel = (
      <section className="venue-aside" data-venue-panel aria-labelledby="venue-panel-title">
        <div className="panel-head">
          <h2 id="venue-panel-title" tabIndex={-1} data-panel-heading ref={(el) => el?.focus()}>
            {venue.name}
          </h2>
          <button type="button" className="close-button" onClick={onClose}>
            Fechar
          </button>
        </div>
        <Details venue={venue} />
        <ShowList shows={upcoming} />
      </section>
    );
    // On the home page the panel lives in the right drawer; elsewhere it renders in place.
    const slot = document.getElementById("venue-slot");
    return slot ? createPortal(panel, slot) : panel;
  }

  const expanded = snap === EXPANDED;
  return (
    <Drawer
      open
      onOpenChange={(open, details) => {
        // Tapping another pin while the sheet is at peek must swap venues, not close the sheet.
        const target = (details.event?.target ?? null) as Element | null;
        if (!open && target?.closest?.("[data-pin]")) return details.cancel();
        if (!open) onClose();
      }}
      snapPoints={[PEEK_PX, EXPANDED]}
      snapPoint={snap}
      onSnapPointChange={setSnap}
      modalAbove={PEEK_PX}
    >
      <DrawerContent
        className="venue-sheet"
        data-venue-panel
        data-snap={expanded ? "expanded" : "peek"}
        initialFocus="[data-panel-heading]"
        finalFocus={returnFocusTo}
      >
        <DrawerHandle className="sheet-handle" aria-label={expanded ? "Recolher" : "Expandir"} />
        <div className="panel-head">
          <DrawerTitle tabIndex={-1} data-panel-heading>
            {venue.name}
          </DrawerTitle>
          <button type="button" className="close-button" onClick={onClose}>
            Fechar
          </button>
        </div>
        {expanded ? (
          <div className="sheet-scroll">
            <Details venue={venue} />
            <ShowList shows={upcoming} />
          </div>
        ) : (
          <>
            <ShowList shows={nextShow ? [nextShow] : []} />
            <button type="button" className="text-button" onClick={() => setSnap(EXPANDED)}>
              Ver mais
            </button>
          </>
        )}
      </DrawerContent>
    </Drawer>
  );
}
