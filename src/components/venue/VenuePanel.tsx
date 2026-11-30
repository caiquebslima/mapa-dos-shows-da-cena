"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeftIcon, ChevronRightIcon, MapPinIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { dayKey } from "@/lib/dates";
import type { PublicShow, PublicVenue } from "@/lib/db/queries";
import { mapsUrl, streetLine } from "@/lib/format";
import { useIsDesktop } from "@/lib/hooks/useIsDesktop";
import { isPageEscape } from "@/lib/keys";
import { ShowList } from "./ShowList";
import { PEEK_FRACTION } from "./sheet";

const PEEK = PEEK_FRACTION;
const EXPANDED = 0.9;

type Props = {
  venue: PublicVenue;
  shows: PublicShow[];
  onClose: () => void;
  returnFocusTo: () => HTMLElement | null;
  /** Desktop: show the card in the agenda drawer (#venue-slot) of the full-page map ("/", /sp, /rj,
   * /pr) instead of where it's rendered. */
  inDrawer?: boolean;
  /** Phones: the nearest venues before and after this one ("‹ ›"), and how to go to one. */
  steps?: { prev: string | null; next: string | null; go: (dir: 1 | -1) => void };
};

/** The address line under the venue name, opening it in Google Maps. */
function Address({ venue }: { venue: PublicVenue }) {
  return (
    <a
      href={mapsUrl(venue)}
      target="_blank"
      rel="noopener"
      className="inline-flex min-h-11 items-center gap-1.5 text-sm underline-offset-4 hover:underline"
    >
      <MapPinIcon aria-hidden className="size-4 shrink-0" />
      {streetLine(venue.address) ?? "Ver no Google Maps"}
      <span className="sr-only"> (abre no Google Maps)</span>
    </a>
  );
}

function CloseButton({ onClose }: { onClose: () => void }) {
  return (
    <Button
      variant="ghost"
      size="icon"
      className="-mr-2 size-11 shrink-0"
      onClick={onClose}
      aria-label="Fechar"
    >
      <XIcon aria-hidden />
    </Button>
  );
}

/** The selected venue's card: in the right drawer on desktop, in a two-height bottom sheet on mobile. */
export function VenuePanel({ venue, shows, onClose, returnFocusTo, inDrawer, steps }: Props) {
  const isDesktop = useIsDesktop();
  const [snap, setSnap] = useState<number | string | null>(PEEK);
  const now = new Date();
  const upcoming = shows.filter((s) => new Date(s.starts_at) >= now);
  const nextShow = upcoming.find((s) => !s.canceled_at);
  const today = dayKey(now);

  // In the drawer: wait for its slot to exist (the drawer mounts its content when it opens). It used to
  // check for the path "/", so on /rj and /pr the card was drawn over the map instead.
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => {
    if (!isDesktop || !inDrawer) return;
    const find = () => setSlot(document.getElementById("venue-slot"));
    find();
    const watch = new MutationObserver(find);
    watch.observe(document.body, { childList: true, subtree: true });
    return () => watch.disconnect();
  }, [isDesktop, inDrawer]);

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
        <Card
          key={venue.id}
          data-venue-panel
          aria-labelledby="venue-panel-title"
          className="boil-in pencil-shadow my-2"
        >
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
            <ShowList shows={upcoming} today={today} />
          </CardContent>
        </Card>
      </>
    );
    // On a full-page map the card lives in the right drawer (which may mount a moment later).
    if (inDrawer) return slot ? createPortal(card, slot) : null;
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
        className="boil-in doodle-alt h-dvh border-b-0 bg-background px-4 pb-4 data-[vaul-drawer-direction=bottom]:mt-0 data-[vaul-drawer-direction=bottom]:max-h-none"
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          document.querySelector<HTMLElement>("[data-venue-panel] [data-panel-heading]")?.focus();
        }}
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          returnFocusTo()?.focus();
        }}
      >
        <div className="flex items-start justify-between gap-2 pt-2">
          <DrawerTitle
            tabIndex={-1}
            data-panel-heading
            className="scribble text-2xl leading-tight font-bold outline-none"
          >
            {venue.name}
          </DrawerTitle>
          <div className="flex shrink-0 items-center">
            {steps?.prev && (
              <Button
                variant="ghost"
                size="icon"
                className="size-11"
                onClick={() => steps.go(-1)}
                aria-label={`Casa anterior: ${steps.prev}`}
              >
                <ChevronLeftIcon aria-hidden />
              </Button>
            )}
            {steps?.next && (
              <Button
                variant="ghost"
                size="icon"
                className="size-11"
                onClick={() => steps.go(1)}
                aria-label={`Próxima casa: ${steps.next}`}
              >
                <ChevronRightIcon aria-hidden />
              </Button>
            )}
            <CloseButton onClose={onClose} />
          </div>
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
            <ShowList shows={upcoming} today={today} />
          ) : (
            <>
              {/* Above the show: at the peek height a long show card pushed it off the screen. */}
              <Button variant="outline" className="mb-3 w-full" onClick={() => setSnap(EXPANDED)}>
                Ver mais
              </Button>
              <ShowList shows={nextShow ? [nextShow] : []} today={today} />
            </>
          )}
        </div>
      </DrawerContent>
    </Drawer>
  );
}
