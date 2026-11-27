import { eventStatus, formatShowDateTime, formatShowTime } from "@/lib/dates";
import type { PublicShow } from "@/lib/db/queries";

function price(s: PublicShow): string | null {
  if (s.is_free) return "Grátis";
  if (s.price_min !== null && s.price_max !== null && s.price_min !== s.price_max)
    return `R$ ${s.price_min}–${s.price_max}`;
  const one = s.price_min ?? s.price_max;
  return one === null ? null : `R$ ${one}`;
}

/** A list of shows: date/time, lineup (links to band pages), price and ticket link. */
export function ShowList({
  shows,
  now,
  venueOf,
  timeOnly = false,
}: {
  shows: PublicShow[];
  now: Date;
  /** When set, each show also names its venue, linking to it on the map. */
  venueOf?: (s: PublicShow) => { slug: string; name: string } | undefined;
  /** Show only the time (the list is already grouped by day). */
  timeOnly?: boolean;
}) {
  if (shows.length === 0) return <p className="muted">Nenhum show por enquanto.</p>;
  return (
    <ul className="show-list">
      {shows.map((s) => {
        const canceled = eventStatus(s, now) === "canceled";
        const lineup = s.bands.map((b) => b.name).join(" + ");
        const cost = price(s);
        return (
          <li key={s.id} data-show className={canceled ? "show canceled" : "show"}>
            <p className="show-when">
              <time dateTime={s.starts_at}>
                {timeOnly
                  ? formatShowTime(new Date(s.starts_at))
                  : formatShowDateTime(new Date(s.starts_at))}
              </time>
              {canceled && <span className="badge"> cancelado</span>}
            </p>
            {venueOf?.(s) && (
              <p className="show-venue">
                <a href={`/?venue=${venueOf(s)!.slug}`}>{venueOf(s)!.name}</a>
              </p>
            )}
            {s.title && <p className="show-title">{s.title}</p>}
            <p className="show-bands">
              {s.bands.map((b, i) => (
                <span key={b.slug}>
                  {i > 0 && " + "}
                  <a href={`/bandas/${b.slug}`}>{b.name}</a>
                </span>
              ))}
            </p>
            <p className="show-meta">
              {cost && <span>{cost}</span>}
              {s.ticket_url && !canceled && (
                <a
                  href={s.ticket_url}
                  target="_blank"
                  rel="noopener"
                  aria-label={`Ingressos para ${lineup || "o show"}`}
                >
                  Ingressos
                </a>
              )}
            </p>
          </li>
        );
      })}
    </ul>
  );
}
