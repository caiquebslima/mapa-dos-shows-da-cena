import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { ArrowLeftIcon, MapIcon, MapPinIcon, TicketIcon } from "lucide-react";
import { JsonLd } from "@/components/JsonLd";
import { homePath, ufOfState } from "@/lib/states";
import { AddToCalendar } from "@/components/shows/AddToCalendar";
import { CopyLink } from "@/components/shows/CopyLink";
import { Button } from "@/components/ui/button";
import { calendarEvent, googleCalendarUrl } from "@/lib/calendar";
import { cachedHomeData, cachedShowPage } from "@/lib/db/cached";
import { formatShowDateTime } from "@/lib/dates";
import { mapsUrl, priceLabel, streetLine } from "@/lib/format";
import { trackAttrs } from "@/lib/track";
import { musicEventJsonLd } from "@/lib/seo";
import { SITE_NAME, SITE_URL } from "@/lib/site";

export async function generateStaticParams() {
  const { shows } = await cachedHomeData();
  // Cache Components needs at least one sample param; "_" renders the 404 page.
  return shows.length ? shows.map((s) => ({ id: s.id })) : [{ id: "_" }];
}

const lineupOf = (bands: { name: string }[]) => bands.map((b) => b.name).join(" + ");

export async function generateMetadata({ params }: PageProps<"/shows/[id]">): Promise<Metadata> {
  const data = await cachedShowPage((await params).id);
  if (!data) return {};
  const { show, venue } = data;
  const name = show.title ?? lineupOf(show.bands);
  return {
    title: `${name} na ${venue.name} | ${SITE_NAME}`,
    description: `${formatShowDateTime(new Date(show.starts_at))} na ${venue.name}${venue.city ? `, ${venue.city}` : ""}.`,
    alternates: { canonical: `/shows/${show.id}` },
  };
}

// Content renders inside Suspense: after an on-demand revalidation Next re-renders at request time,
// and `params` must not be read outside a Suspense boundary then.
export default function ShowPage({ params }: PageProps<"/shows/[id]">) {
  return (
    <Suspense
      fallback={
        <main className="page">
          <p className="muted">Carregando…</p>
        </main>
      }
    >
      <ShowContent id={params.then((p) => p.id)} />
    </Suspense>
  );
}

/** A titled card, like the venue card on the map. */
function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = `s-${title.toLowerCase()}`;
  return (
    <section aria-labelledby={id} className="doodle flex flex-col gap-3 bg-card p-5">
      <h2 id={id} className="text-lg font-bold">
        {title}
      </h2>
      {children}
    </section>
  );
}

function ExternalLink({
  href,
  children,
  ...rest
}: { href: string; children: ReactNode } & Record<`data-${string}`, string>) {
  return (
    <a
      href={href}
      {...rest}
      target="_blank"
      rel="noopener"
      className="inline-flex min-h-11 items-center underline underline-offset-4"
    >
      {children}
    </a>
  );
}

async function ShowContent({ id }: { id: Promise<string> }) {
  const data = await cachedShowPage(await id);
  if (!data) notFound();
  const { show, venue, bands, past } = data;
  const lineup = lineupOf(show.bands);
  const price = priceLabel(show);
  const canceled = Boolean(show.canceled_at);

  return (
    <main className="page flex flex-col gap-6">
      <Link
        href={`${homePath(ufOfState(venue.state))}?view=agenda`}
        className="mt-2 inline-flex min-h-11 w-fit items-center gap-1.5 text-sm underline-offset-4 hover:underline"
      >
        <ArrowLeftIcon aria-hidden className="size-4" /> Agenda
      </Link>

      <header className="flex flex-col gap-3">
        <p className="font-bold first-letter:uppercase">
          <time dateTime={show.starts_at}>{formatShowDateTime(new Date(show.starts_at))}</time>
          {" · "}
          <Link href={`/casas/${venue.slug}`} className="underline underline-offset-4">
            {venue.name}
          </Link>
        </p>
        <h1 className={canceled ? "line-through" : undefined}>{show.title ?? lineup}</h1>
        {show.title && lineup && <p className="text-lg">{lineup}</p>}
        {(canceled || past) && (
          <p role="status" className="doodle-alt w-fit px-3 py-1 text-sm font-bold uppercase">
            {canceled ? "Show cancelado" : "Esse show já aconteceu"}
          </p>
        )}
        {!canceled && !past && (price || show.ticket_url) && (
          <div className="flex flex-wrap items-center gap-4">
            {show.ticket_url && (
              <Button asChild size="lg" className="doodle-alt pencil-shadow">
                <a
                  href={show.ticket_url}
                  target="_blank"
                  rel="noopener"
                  {...trackAttrs("ticket_clicked", { show: show.id, from: "show_page" })}
                >
                  <TicketIcon aria-hidden /> Comprar ingresso
                </a>
              </Button>
            )}
            {price && <span className="text-lg font-bold">{price}</span>}
          </div>
        )}
        {!canceled && !past && (
          <AddToCalendar
            icsHref={`/shows/${show.id}/agenda.ics`}
            googleHref={googleCalendarUrl(calendarEvent(show, venue, SITE_URL))}
          />
        )}
        {/* Any show, past or canceled too: the link opens this page directly. */}
        <div className="-ml-2 flex flex-wrap items-center">
          <CopyLink path={`/shows/${show.id}`} />
        </div>
      </header>

      <Section title="Bandas">
        <ul className="flex flex-col gap-3">
          {bands.map((b) => {
            const links = [
              b.instagram && { href: b.instagram, label: "Instagram" },
              b.listen_url && { href: b.listen_url, label: "Ouvir" },
              b.lastfm_url && { href: b.lastfm_url, label: "Last.fm" },
            ].filter((l): l is { href: string; label: string } => Boolean(l));
            return (
              <li
                key={b.slug}
                className="flex flex-wrap items-baseline gap-x-4 border-b border-dashed border-muted-foreground/40 pb-2 last:border-0"
              >
                <Link
                  href={`/bandas/${b.slug}`}
                  className="inline-flex min-h-11 items-center font-bold underline-offset-4 hover:underline"
                >
                  {b.name}
                </Link>
                {b.founded_year && (
                  <span className="text-sm text-muted-foreground">desde {b.founded_year}</span>
                )}
                <span className="flex flex-wrap gap-x-4 text-sm">
                  {links.map((l) => (
                    <ExternalLink
                      key={l.label}
                      href={l.href}
                      {...trackAttrs("band_link_opened", { band: b.slug, kind: l.label })}
                    >
                      {l.label}
                      <span className="sr-only"> de {b.name}</span>
                    </ExternalLink>
                  ))}
                </span>
              </li>
            );
          })}
        </ul>
      </Section>

      <Section title="Local">
        <p>
          <Link
            href={`/casas/${venue.slug}`}
            className="text-lg font-bold underline-offset-4 hover:underline"
          >
            {venue.name}
          </Link>
        </p>
        <a
          href={mapsUrl(venue)}
          target="_blank"
          rel="noopener"
          {...trackAttrs("directions_opened", { venue: venue.slug, from: "show_page" })}
          className="inline-flex min-h-11 w-fit items-center gap-1.5 underline-offset-4 hover:underline"
        >
          <MapPinIcon aria-hidden className="size-4 shrink-0" />
          {streetLine(venue.address) ?? "Ver no Google Maps"}
          <span className="sr-only"> (abre no Google Maps)</span>
        </a>
        <div className="flex flex-wrap gap-x-5 text-sm">
          <Link
            href={`${homePath(ufOfState(venue.state))}?venue=${venue.slug}`}
            className="inline-flex min-h-11 items-center gap-1.5 underline underline-offset-4"
          >
            <MapIcon aria-hidden className="size-4" /> Ver no mapa
          </Link>
          {venue.instagram && <ExternalLink href={venue.instagram}>Instagram da casa</ExternalLink>}
        </div>
      </Section>

      <Section title="Ingressos">
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
          <dt className="text-muted-foreground">Preço</dt>
          <dd className="font-bold">{price ?? "Não informado"}</dd>
          <dt className="text-muted-foreground">Ingressos</dt>
          <dd>
            {show.ticket_url ? (
              <ExternalLink href={show.ticket_url}>Página de venda</ExternalLink>
            ) : (
              "Não informado"
            )}
          </dd>
        </dl>
      </Section>

      <JsonLd data={[musicEventJsonLd(show, venue)]} />
    </main>
  );
}
