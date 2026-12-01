import Link from "next/link";
import { ChevronRightIcon, TicketIcon } from "lucide-react";
import { CopyLink } from "@/components/shows/CopyLink";
import { Button } from "@/components/ui/button";
import { homePath, STATES, ufOfState } from "@/lib/states";
import { cn } from "@/lib/utils";
import { trackAttrs } from "@/lib/track";
import { dayKey, showDateParts } from "@/lib/dates";
import { priceLabel } from "@/lib/format";
import type { PublicShow } from "@/lib/db/queries";

/** Shows as a stack of small hand-drawn cards: a date stamp, the lineup (band pages), price and tickets.
 * The whole card opens the show page; the links inside (venue, bands, tickets) sit above it. */
export function ShowList({
  shows,
  venueOf,
  timeOnly = false,
  today,
}: {
  shows: PublicShow[];
  /** When set, each show also names its venue, linking to it on the map. */
  venueOf?: (
    s: PublicShow,
  ) => { slug: string; name: string; state: string; city: string | null } | undefined;
  /** Show only the time in the stamp (the list is already grouped by day). */
  timeOnly?: boolean;
  /** Today's São Paulo day ("2026-11-30"): its shows get a boiling outline, like the map's active
   * borders. Left out where the page is cached for the day and "today" could be stale. */
  today?: string;
}) {
  if (shows.length === 0)
    return <p className="text-sm text-muted-foreground">Nenhum show por enquanto.</p>;
  return (
    <ul className="flex flex-col gap-3">
      {shows.map((s, i) => {
        const canceled = Boolean(s.canceled_at);
        const lineup = s.bands.map((b) => b.name).join(" + ");
        const cost = priceLabel(s);
        const when = showDateParts(new Date(s.starts_at));
        const venue = venueOf?.(s);
        return (
          <li
            key={s.id}
            data-show
            data-today={
              today && !canceled && dayKey(new Date(s.starts_at)) === today ? "" : undefined
            }
            className={cn(
              "relative flex gap-3 bg-note p-3 data-today:bg-note-today transition-transform hover:-translate-y-0.5 motion-reduce:hover:translate-y-0",
              i % 2 ? "doodle-alt rotate-[0.4deg]" : "doodle -rotate-[0.3deg]",
              canceled && "opacity-70",
            )}
          >
            {/* Date stamp: the card's link, stretched over the whole card by its ::after. Inked in
                solid so the dates make a column the eye can run down. */}
            <Link
              href={`/shows/${s.id}`}
              {...trackAttrs("show_opened", { show: s.id })}
              className={cn(
                "flex w-14 shrink-0 flex-col items-center justify-center bg-foreground text-center leading-none text-background after:absolute after:inset-0 after:content-['']",
                i % 2 ? "doodle" : "doodle-alt",
              )}
            >
              {/* Screen readers hear "Detalhes do show: <lineup>" and then the date shown, so the
                  link's name includes its visible text (WCAG 2.5.3). */}
              <span className="sr-only">Detalhes do show{lineup ? `: ${lineup}` : ""}, </span>
              <time dateTime={s.starts_at} className="flex flex-col items-center gap-0.5 py-1.5">
                {!timeOnly && <span className="text-[0.7rem] uppercase">{when.weekday}</span>}
                {!timeOnly && <span className="text-xl font-bold">{when.day}</span>}
                {!timeOnly && <span className="text-[0.7rem] uppercase">{when.month}</span>}
                <span className={cn("font-bold", timeOnly ? "text-base" : "text-xs")}>
                  {when.time}
                </span>
              </time>
            </Link>

            <div className="flex min-w-0 flex-1 flex-col gap-1">
              {venue && (
                <p className="flex flex-wrap items-baseline gap-x-2">
                  <a
                    href={`${homePath(ufOfState(venue.state))}?venue=${venue.slug}`}
                    className="relative z-10 inline-flex min-h-6 w-fit items-center text-sm font-bold underline-offset-4 hover:underline sm:text-base"
                  >
                    {venue.name}
                  </a>
                  {/* The city, quieter: the agenda mixes São Paulo with Sorocaba, Santos… */}
                  <span className="text-sm text-muted-foreground">
                    {venue.city ?? STATES[ufOfState(venue.state)].capital}
                  </span>
                </p>
              )}
              {s.title && <p className="text-sm italic">{s.title}</p>}
              {/* 24px lines keep the band links at least 24px tall (WCAG 2.5.8). */}
              <p className={cn("text-sm leading-6 sm:text-base", canceled && "line-through")}>
                {s.bands.map((b, j) => (
                  <span key={b.slug}>
                    {j > 0 && " + "}
                    <Link
                      href={`/bandas/${b.slug}`}
                      className="relative z-10 underline decoration-1 underline-offset-2"
                    >
                      {b.name}
                    </Link>
                  </span>
                ))}
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                {canceled && (
                  <span className="doodle-alt px-2 py-0.5 text-xs font-bold uppercase">
                    cancelado
                  </span>
                )}
                {cost && !canceled && <span className="text-sm font-bold">{cost}</span>}
                <span className="ml-auto flex flex-wrap items-center justify-end gap-1">
                  {s.ticket_url && !canceled && (
                    <Button asChild size="sm" variant="outline" className="relative z-10">
                      <a
                        href={s.ticket_url}
                        target="_blank"
                        rel="noopener"
                        {...trackAttrs("ticket_clicked", { show: s.id, from: "card" })}
                        aria-label={`Ingressos para ${lineup || "o show"}`}
                      >
                        <TicketIcon aria-hidden /> Ingressos
                      </a>
                    </Button>
                  )}
                  {/* Copies the show page's link (it opens straight on this show). */}
                  <CopyLink
                    path={`/shows/${s.id}`}
                    label={`Copiar link do show${lineup ? `: ${lineup}` : ""}`}
                  />
                </span>
              </div>
            </div>
            <ChevronRightIcon aria-hidden className="size-5 shrink-0 self-center opacity-60" />
          </li>
        );
      })}
    </ul>
  );
}
