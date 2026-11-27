"use client";

import type { ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { Tabs, TabsList, TabsPanel, TabsTab } from "@ui-sdk/react/tabs";
import { Agenda } from "@/components/agenda/Agenda";
import { VenueMap } from "@/components/map/VenueMap";
import { dayKey } from "@/lib/dates";
import type { PublicShow, PublicVenue } from "@/lib/db/queries";
import { useIsDesktop } from "@/lib/hooks/useIsDesktop";
import { useToday } from "@/lib/hooks/useToday";
import { setQueryParams } from "@/lib/url";

type Props = { venues: PublicVenue[]; shows: PublicShow[]; today: string; children: ReactNode };

/** Home: map + agenda side by side on desktop; two full-screen tabs on mobile. */
export function HomeView({ venues, shows, today: serverToday, children }: Props) {
  const params = useSearchParams();
  const isDesktop = useIsDesktop();
  const today = useToday(serverToday);
  const date = params.get("date");
  const view = params.get("view") === "agenda" ? "agenda" : "mapa";

  // Desktop only: venues with a (non-canceled) show on the chosen day light up.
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

  const map = (
    <VenueMap venues={venues} shows={shows} highlightedVenueIds={highlighted}>
      {children}
    </VenueMap>
  );
  const agenda = <Agenda shows={shows} venues={venues} today={today} date={date} />;

  if (isDesktop) {
    return (
      <div className="home-desktop">
        <div className="home-map">{map}</div>
        <div className="home-side">{agenda}</div>
      </div>
    );
  }

  return (
    <Tabs
      value={view}
      onValueChange={(v) => setQueryParams({ view: v === "agenda" ? "agenda" : null })}
    >
      <TabsList aria-label="Visualização" className="view-tabs">
        <TabsTab value="mapa">Mapa</TabsTab>
        <TabsTab value="agenda">Agenda</TabsTab>
      </TabsList>
      <TabsPanel value="mapa">{map}</TabsPanel>
      <TabsPanel value="agenda">{agenda}</TabsPanel>
    </Tabs>
  );
}
