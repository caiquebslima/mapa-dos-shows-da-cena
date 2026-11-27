import { TicketIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { showDateParts } from "@/lib/dates";
import type { PublicShow } from "@/lib/db/queries";

function price(s: PublicShow): string | null {
  if (s.is_free) return "Grátis";
  if (s.price_min !== null && s.price_max !== null && s.price_min !== s.price_max)
    return `R$ ${s.price_min}–${s.price_max}`;
  const one = s.price_min ?? s.price_max;
  return one === null ? null : `R$ ${one}`;
}

/** Shows as a stack of small hand-drawn cards: a date stamp, the lineup (band pages), price and tickets. */
export function ShowList({
  shows,
  venueOf,
  timeOnly = false,
}: {
  shows: PublicShow[];
  /** When set, each show also names its venue, linking to it on the map. */
  venueOf?: (s: PublicShow) => { slug: string; name: string } | undefined;
  /** Show only the time in the stamp (the list is already grouped by day). */
  timeOnly?: boolean;
}) {
  if (shows.length === 0)
    return <p className="text-sm text-muted-foreground">Nenhum show por enquanto.</p>;
  return (
    <ul className="flex flex-col gap-3">
      {shows.map((s, i) => {
        const canceled = Boolean(s.canceled_at);
        const lineup = s.bands.map((b) => b.name).join(" + ");
        const cost = price(s);
        const when = showDateParts(new Date(s.starts_at));
        const venue = venueOf?.(s);
        return (
          <li
            key={s.id}
            data-show
            className={cn(
              "flex gap-3 bg-card p-3",
              i % 2 ? "doodle-alt rotate-[0.4deg]" : "doodle -rotate-[0.3deg]",
              canceled && "opacity-70",
            )}
          >
            {/* Date stamp */}
            <div
              className={cn(
                "flex w-14 shrink-0 flex-col items-center justify-center text-center leading-none",
                i % 2 ? "doodle" : "doodle-alt",
              )}
            >
              <time dateTime={s.starts_at} className="flex flex-col items-center gap-0.5 py-1.5">
                {!timeOnly && <span className="text-[0.7rem] uppercase">{when.weekday}</span>}
                {!timeOnly && <span className="text-xl font-bold">{when.day}</span>}
                {!timeOnly && <span className="text-[0.7rem] uppercase">{when.month}</span>}
                <span className={cn("font-bold", timeOnly ? "text-base" : "text-xs")}>
                  {when.time}
                </span>
              </time>
            </div>

            <div className="flex min-w-0 flex-1 flex-col gap-1">
              {venue && (
                <a
                  href={`/?venue=${venue.slug}`}
                  className="font-bold underline-offset-4 hover:underline"
                >
                  {venue.name}
                </a>
              )}
              {s.title && <p className="text-sm italic">{s.title}</p>}
              <p className={cn("leading-snug", canceled && "line-through")}>
                {s.bands.map((b, j) => (
                  <span key={b.slug}>
                    {j > 0 && " + "}
                    <a
                      href={`/bandas/${b.slug}`}
                      className="underline decoration-1 underline-offset-2"
                    >
                      {b.name}
                    </a>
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
                {s.ticket_url && !canceled && (
                  <Button asChild size="sm" variant="outline" className="ml-auto">
                    <a
                      href={s.ticket_url}
                      target="_blank"
                      rel="noopener"
                      aria-label={`Ingressos para ${lineup || "o show"}`}
                    >
                      <TicketIcon aria-hidden /> Ingressos
                    </a>
                  </Button>
                )}
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
