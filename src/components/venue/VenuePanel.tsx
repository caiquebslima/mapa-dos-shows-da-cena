"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeftIcon, MapPinIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import type { PublicShow, PublicVenue } from "@/lib/db/queries";
import { useIsDesktop } from "@/lib/hooks/useIsDesktop";
import { isPageEscape } from "@/lib/keys";
import { ShowList } from "./ShowList";
import { PEEK_FRACTION } from "./sheet";

const PEEK = PEEK_FRACTION;
const EXPANDED = 0.9;

/** "Rua Belmiro Braga, 119, São Paulo, SP" (falls back to the venue name when there's no address yet). */
function fullAddress(v: PublicVenue): string {
  return [v.address ?? v.name, v.city ?? "São Paulo", "SP"].join(", ");
}

const mapsUrl = (v: PublicVenue) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fullAddress(v))}`;

type Props = {
  venue: PublicVenue;
  shows: PublicShow[];
  onClose: () => void;
  returnFocusTo: () => HTMLElement | null;
  /** Home page: closes the venue and shows the whole agenda again. */
  onBack?: () => void;
};

/** Full address under the venue name, opening it in Google Maps. */
function Address({ venue }: { venue: PublicVenue }) {
  return (
    <a
      href={mapsUrl(venue)}
      target="_blank"
      rel="noopener"
      className="inline-flex min-h-11 items-center gap-1.5 text-sm underline decoration-wavy decoration-1 underline-offset-4"
    >
      <MapPinIcon aria-hidden className="size-4 shrink-0" />
      {fullAddress(venue)}
      <span className="sr-only"> (abre no Google Maps)</span>
    </a>
  );
}

function BackButton({ onBack }: { onBack: () => void }) {
  return (
    <Button variant="ghost" size="sm" className="-ml-2 min-h-11 self-start" onClick={onBack}>
      <ArrowLeftIcon aria-hidden />
      Voltar para a agenda
    </Button>
  );
}

function CloseButton({ onClose }: { onClose: () => void }) {
  return (
    <Button variant="outline" size="icon" onClick={onClose} aria-label="Fechar">
      <XIcon aria-hidden />
    </Button>
  );
}

/** The selected venue's card: in the right drawer on desktop, in a two-height bottom sheet on mobile. */
export function VenuePanel({ venue, shows, onClose, returnFocusTo, onBack }: Props) {
  const isDesktop = useIsDesktop();
  const [snap, setSnap] = useState<number | string | null>(PEEK);
  const now = new Date();
  const upcoming = shows.filter((s) => new Date(s.starts_at) >= now);
  const nextShow = upcoming.find((s) => !s.canceled_at);

  // Home page: wait for the drawer's slot to exist (the drawer mounts its content when it opens).
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const [onHome] = useState(
    () => typeof window !== "undefined" && window.location.pathname === "/",
  );
  useEffect(() => {
    if (!isDesktop || !onHome) return;
    const find = () => setSlot(document.getElementById("venue-slot"));
    find();
    const watch = new MutationObserver(find);
    watch.observe(document.body, { childList: true, subtree: true });
    return () => watch.disconnect();
  }, [isDesktop, onHome]);

  // Desktop: Esc closes the card from anywhere on the page, like closing a place in Google Maps.
  useEffect(() => {
    if (!isDesktop) return;
    const onKey = (e: KeyboardEvent) => isPageEscape(e) && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [isDesktop, onClose]);

  if (isDesktop === null) return null;

  if (isDesktop) {
    const card = (
      <>
        {onBack && <BackButton onBack={onBack} />}
        <Card data-venue-panel aria-labelledby="venue-panel-title" className="pencil-shadow my-2">
          <CardHeader>
            <CardTitle>
              <h2
                id="venue-panel-title"
                tabIndex={-1}
                data-panel-heading
                ref={(el) => el?.focus()}
                className="scribble text-2xl leading-tight font-bold outline-none"
              >
                {venue.name}
              </h2>
            </CardTitle>
            <CardAction>
              <CloseButton onClose={onClose} />
            </CardAction>
            <Address venue={venue} />
          </CardHeader>
          <CardContent>
            <ShowList shows={upcoming} />
          </CardContent>
        </Card>
      </>
    );
    // On the home page the card lives in the right drawer (which may mount a moment later); elsewhere in place.
    if (onHome) return slot ? createPortal(card, slot) : null;
    return card;
  }

  const expanded = snap === EXPANDED;
  return (
    <Drawer
      open
      modal={false}
      snapPoints={[PEEK, EXPANDED]}
      activeSnapPoint={snap}
      setActiveSnapPoint={setSnap}
      onOpenChange={(open) => !open && onClose()}
    >
      <DrawerContent
        overlay={false}
        data-venue-panel
        data-snap={expanded ? "expanded" : "peek"}
        className="doodle-alt h-dvh border-b-0 bg-background px-4 pb-4 data-[vaul-drawer-direction=bottom]:mt-0 data-[vaul-drawer-direction=bottom]:max-h-none"
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          document.querySelector<HTMLElement>("[data-venue-panel] [data-panel-heading]")?.focus();
        }}
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          returnFocusTo()?.focus();
        }}
      >
        {onBack && <BackButton onBack={onBack} />}
        <div className="flex items-start justify-between gap-2 pt-2">
          <DrawerTitle
            tabIndex={-1}
            data-panel-heading
            className="scribble text-2xl leading-tight font-bold outline-none"
          >
            {venue.name}
          </DrawerTitle>
          <CloseButton onClose={onClose} />
        </div>
        <DrawerDescription asChild>
          <div>
            <Address venue={venue} />
          </div>
        </DrawerDescription>
        <div
          className="min-h-0 flex-1 overflow-y-auto pt-2"
          data-vaul-no-drag={expanded ? "" : undefined}
        >
          {expanded ? (
            <ShowList shows={upcoming} />
          ) : (
            <>
              <ShowList shows={nextShow ? [nextShow] : []} />
              <Button variant="outline" className="mt-3 w-full" onClick={() => setSnap(EXPANDED)}>
                Ver mais
              </Button>
            </>
          )}
        </div>
      </DrawerContent>
    </Drawer>
  );
}
