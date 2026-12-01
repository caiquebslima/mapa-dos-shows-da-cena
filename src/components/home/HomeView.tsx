"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { CalendarDaysIcon, ChevronRightIcon, XIcon } from "lucide-react";
import { Agenda } from "@/components/agenda/Agenda";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer";
import type { Uf } from "@/lib/states";
import { VenueMap } from "@/components/map/VenueMap";
import { dayKey } from "@/lib/dates";
import type { PublicShow, PublicVenue } from "@/lib/db/queries";
import { useIsDesktop } from "@/lib/hooks/useIsDesktop";
import { useToday } from "@/lib/hooks/useToday";
import { isPageEscape } from "@/lib/keys";
import { setQueryParams } from "@/lib/url";
import { track } from "@/lib/analytics";
import { cn } from "@/lib/utils";

type Props = {
  uf: Uf;
  venues: PublicVenue[];
  shows: PublicShow[];
  today: string;
  children: ReactNode;
};

/** Home: the map fills the page; the agenda (and, on desktop, the selected venue) lives in a drawer
 * tucked against the right edge. Below desktop width it's a near full-page sheet instead, over a
 * dimmed strip of the map, so it reads as a layer above the map rather than a squeezed column. */
export function HomeView({ uf, venues, shows, today: serverToday, children }: Props) {
  const params = useSearchParams();
  const isDesktop = useIsDesktop();
  const today = useToday(serverToday);
  const date = params.get("date");
  const venueSelected = Boolean(params.get("venue"));
  // null until the user toggles: follow the ?view=agenda link. The link only counts after the first
  // frame: vaul never mounts a drawer that is already open on its first render, so opening on the
  // first render showed the "Fechar" tab with no drawer.
  const [userOpen, setUserOpen] = useState<boolean | null>(null);
  const [painted, setPainted] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setPainted(true));
    return () => cancelAnimationFrame(id);
  }, []);
  const linkedOpen = painted && params.get("view") === "agenda";
  // On desktop the selected venue shows inside the drawer, so selecting one opens it.
  const open = (userOpen ?? linkedOpen) || (isDesktop === true && venueSelected);
  const headingRef = useRef<HTMLHeadingElement>(null);

  function toggle(next: boolean) {
    setUserOpen(next);
    if (next) track("agenda_opened", { uf });
    setQueryParams({ view: next ? "agenda" : null });
    if (!next && isDesktop && venueSelected) setQueryParams({ venue: null });
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => isPageEscape(e) && !venueSelected && toggle(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  // Shows tonight: the closed Agenda tab boils, like the map borders of cities with shows.
  const showsToday = shows.some((s) => !s.canceled_at && dayKey(new Date(s.starts_at)) === today);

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
      <VenueMap
        uf={uf}
        venues={venues}
        shows={shows}
        highlightedVenueIds={highlighted}
        background
        // Clicking the map closes the drawer, so the map is the page again.
        onMapClick={() => open && toggle(false)}
      >
        {children}
      </VenueMap>
      {/* The tab stays on the right border; on desktop it rides along with the drawer when open.
          Below desktop the open sheet covers it, and "Fechar" sits inside the sheet (below). */}
      <Button
        variant="outline"
        className={cn("drawer-tab doodle-alt pencil-shadow", showsToday && !open && "boil-live")}
        data-open={open ? "" : undefined}
        aria-expanded={open}
        aria-controls="side-drawer-body"
        onClick={() => toggle(!open)}
      >
        {open ? <ChevronRightIcon aria-hidden /> : <CalendarDaysIcon aria-hidden />}
        {open ? "Fechar" : "Agenda"}
      </Button>
      {/* Only once the layout is known: a first render in the phone (modal) mode hid the rest of the
          page from screen readers on desktop. The key remounts it when the window crosses 1024px. */}
      {isDesktop !== null && (
        <Drawer
          key={String(isDesktop)}
          direction={isDesktop ? "right" : "bottom"}
          modal={!isDesktop}
          open={open}
          onOpenChange={(next) => !next && toggle(false)}
        >
          <DrawerContent
            overlay={!isDesktop}
            id="side-drawer-body"
            aria-label="Agenda e casa selecionada"
            className="side-drawer boil-in doodle-alt border-r-0 bg-background"
            // A press on the tab counts as "outside" the drawer: it closed it on pointerdown and the
            // tab's click then reopened it. The tab handles itself.
            onInteractOutside={(e) => {
              if ((e.target as Element | null)?.closest(".drawer-tab")) e.preventDefault();
            }}
            // Closing returns focus where our code puts it (the venue's pin, the tab), not to Radix's pick.
            onCloseAutoFocus={(e) => e.preventDefault()}
            onOpenAutoFocus={(e) => {
              e.preventDefault();
              headingRef.current?.focus();
            }}
          >
            <div className="drawer-body" data-vaul-no-drag="">
              {/* Desktop: the selected venue's card is rendered here (see VenuePanel). */}
              <div id="venue-slot" />
              <div className="mt-2 flex items-center justify-between gap-3">
                <DrawerTitle
                  ref={headingRef}
                  tabIndex={-1}
                  className="scribble text-2xl font-bold outline-none"
                >
                  Agenda
                </DrawerTitle>
                {!isDesktop && (
                  <Button
                    variant="ghost"
                    className="-mr-2 min-h-11"
                    aria-controls="side-drawer-body"
                    onClick={() => toggle(false)}
                  >
                    <XIcon aria-hidden /> Fechar
                  </Button>
                )}
              </div>
              <Agenda shows={shows} venues={venues} today={today} date={date} />
              <p className="mt-8 text-sm">
                <Link
                  href="/sobre"
                  className="inline-flex min-h-11 items-center underline-offset-4 hover:underline"
                >
                  Sobre, créditos e privacidade
                </Link>
              </p>
            </div>
          </DrawerContent>
        </Drawer>
      )}
    </>
  );
}
