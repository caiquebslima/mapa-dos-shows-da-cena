import { LogOutIcon } from "lucide-react";
import { AdminTables, type AdminRow } from "@/components/admin/AdminTables";
import { AdminSection, ReviewCard, type Status } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { formatShowDateTime } from "@/lib/dates";
import { SUGGESTION_LABEL, type SuggestionField } from "@/lib/submissions/band-suggestion";
import { requireAdmin } from "@/lib/auth/admin";
import { createServerClient } from "@/lib/supabase/server";
import { signOut } from "./actions";

/** Messages after a decision (?feito=<kind>-<decision>, set by adminAction). Only known codes show. */
const DONE: Record<string, { text: string; approved: boolean }> = {
  "event-approved": { text: "Show aprovado.", approved: true },
  "event-rejected": { text: "Show rejeitado.", approved: false },
  "band-approved": { text: "Banda aprovada.", approved: true },
  "band-rejected": { text: "Banda rejeitada.", approved: false },
  "venue-approved": { text: "Casa aprovada.", approved: true },
  "venue-rejected": { text: "Casa rejeitada.", approved: false },
  "venue-deleted": { text: "Casa excluída, com os shows dela.", approved: false },
  "suggestion-approved": { text: "Sugestão marcada como feita.", approved: true },
  "suggestion-rejected": { text: "Sugestão rejeitada.", approved: false },
};

const SHOWN = 5;

/** One group of pending items: a labeled region (its name is what tests and screen readers use).
 * Empty groups take one line; long ones show the first few and fold the rest. */
function Queue({
  title,
  empty,
  items,
}: {
  title: string;
  empty: string;
  items: React.ReactNode[];
}) {
  const id = `q-${title.toLowerCase().replace(/[^a-z]+/g, "-")}`;
  const heading = (
    <h3 id={id} className="text-base font-bold">
      {title} <span className="font-normal text-muted-foreground">({items.length})</span>
    </h3>
  );
  if (items.length === 0)
    return (
      <section aria-labelledby={id} className="flex flex-wrap items-baseline gap-x-2">
        {heading}
        <p className="text-sm text-muted-foreground">· {empty}</p>
      </section>
    );
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      {heading}
      <ul className="flex flex-col gap-3">{items.slice(0, SHOWN)}</ul>
      {items.length > SHOWN && (
        <details className="group flex flex-col gap-3">
          <summary className="inline-flex min-h-11 w-fit cursor-pointer items-center text-sm font-bold underline-offset-4 hover:underline">
            <span className="group-open:hidden">Mostrar mais {items.length - SHOWN}</span>
            <span className="hidden group-open:inline">Mostrar menos</span>
          </summary>
          <ul className="mt-3 flex flex-col gap-3">{items.slice(SHOWN)}</ul>
        </details>
      )}
    </section>
  );
}

const lineupOf = (eb: { position: number; bands: { name: string; status: string } | null }[]) =>
  [...eb].sort((a, b) => a.position - b.position);

export default async function AdminHome({ searchParams }: PageProps<"/admin">) {
  const { email } = await requireAdmin();
  const { feito } = await searchParams;
  const done = typeof feito === "string" ? DONE[feito] : undefined;
  const db = await createServerClient();
  const [
    pendingEvents,
    pendingBands,
    pendingVenues,
    unplaced,
    unmatched,
    events,
    bands,
    venues,
    suggestions,
  ] = await Promise.all([
    db
      .from("events")
      .select("id, starts_at, venues(name, status), event_bands(position, bands(name, status))")
      .eq("review_status", "pending")
      .order("starts_at"),
    db.from("bands").select("id, name").eq("status", "pending").order("created_at"),
    db.from("venues").select("id, name, city").eq("status", "pending").order("created_at"),
    db
      .from("venues")
      .select("id, name, city")
      .eq("status", "approved")
      .is("map_x", null)
      .order("name"),
    db.from("unmatched_venues").select("name, first_seen").order("first_seen"),
    db
      .from("events")
      .select(
        "id, starts_at, review_status, canceled_at, venues(name), event_bands(position, bands(name, status))",
      )
      .order("starts_at"),
    db.from("bands").select("id, name, status, event_bands(count)").order("name"),
    db.from("venues").select("id, name, city, status, map_x").order("name"),
    db
      .from("band_suggestions")
      .select("id, band_id, field, fields, value, bands(name)")
      .eq("status", "pending")
      .order("created_at"),
  ]);

  const now = new Date();
  const showRows: AdminRow[] = (events.data ?? []).map((e) => {
    const lineup = lineupOf(e.event_bands)
      .map((eb) => eb.bands?.name)
      .join(" + ");
    return {
      id: e.id,
      href: `/admin/eventos/${e.id}`,
      status: e.review_status as Status,
      cells: [
        formatShowDateTime(new Date(e.starts_at)) + (e.canceled_at ? " (cancelado)" : ""),
        e.venues?.name ?? "",
        lineup,
      ],
      search: `${e.venues?.name ?? ""} ${lineup}`,
      upcoming: new Date(e.starts_at) >= now,
    };
  });
  const bandRows: AdminRow[] = (bands.data ?? []).map((b) => {
    const shows = b.event_bands[0]?.count ?? 0;
    return {
      id: b.id,
      href: `/admin/bandas/${b.id}`,
      status: b.status as Status,
      cells: [b.name, shows === 1 ? "1 show" : `${shows} shows`],
      search: b.name,
    };
  });
  const venueRows: AdminRow[] = (venues.data ?? []).map((v) => ({
    id: v.id,
    href: `/admin/casas/${v.id}`,
    status: v.status as Status,
    cells: [v.name, v.city ?? "—", v.map_x === null ? "Sem coordenadas" : "No mapa"],
    // Typing "sem coordenadas" in the table's search lists the venues still off the map.
    search: `${v.name} ${v.city ?? ""} ${v.map_x === null ? "sem coordenadas" : ""}`,
  }));

  const pendingTotal =
    (pendingEvents.data?.length ?? 0) +
    (pendingBands.data?.length ?? 0) +
    (pendingVenues.data?.length ?? 0) +
    (unplaced.data?.length ?? 0) +
    (unmatched.data?.length ?? 0) +
    (suggestions.data?.length ?? 0);

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="scribble text-3xl font-bold">Painel</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Entrou como <strong>{email}</strong>
          </p>
        </div>
        <form action={signOut}>
          <Button type="submit" variant="outline">
            <LogOutIcon aria-hidden /> Sair
          </Button>
        </form>
      </header>

      {done && (
        <p
          role="status"
          className="doodle px-4 py-3 font-bold"
          style={{ borderColor: done.approved ? "var(--approve)" : "var(--reject)" }}
        >
          {done.text}
        </p>
      )}

      <AdminSection
        title="Para revisar"
        id="para-revisar"
        aside={
          <span className="text-sm text-muted-foreground">
            {pendingTotal === 0 ? "Tudo em dia" : `${pendingTotal} itens`}
          </span>
        }
      >
        <div className="flex flex-col gap-8">
          <Queue
            title="Shows pendentes"
            empty="Nada para revisar."
            items={(pendingEvents.data ?? []).map((e) => {
              const lineup = lineupOf(e.event_bands);
              const waiting = [
                e.venues?.status === "pending" && "casa nova",
                lineup.some((eb) => eb.bands?.status === "pending") && "banda nova",
              ].filter(Boolean);
              return (
                <li key={e.id}>
                  <ReviewCard
                    href={`/admin/eventos/${e.id}`}
                    kind="Show"
                    title={`${e.venues?.name ?? "?"} · ${formatShowDateTime(new Date(e.starts_at))}`}
                    detail={lineup.map((eb) => eb.bands?.name).join(" + ")}
                    note={waiting.length ? `Aprove antes: ${waiting.join(" e ")}` : undefined}
                  />
                </li>
              );
            })}
          />

          <Queue
            title="Bandas pendentes"
            empty="Nenhuma banda nova."
            items={(pendingBands.data ?? []).map((b) => (
              <li key={b.id}>
                <ReviewCard href={`/admin/bandas/${b.id}`} kind="Banda" title={b.name} />
              </li>
            ))}
          />

          <Queue
            title="Casas pendentes"
            empty="Nenhuma casa nova."
            items={(pendingVenues.data ?? []).map((v) => (
              <li key={v.id}>
                <ReviewCard
                  href={`/admin/casas/${v.id}`}
                  kind="Casa"
                  title={v.name}
                  detail={v.city ?? undefined}
                />
              </li>
            ))}
          />

          <Queue
            title="Casas sem coordenadas"
            empty="Todas as casas estão no mapa."
            items={(unplaced.data ?? []).map((v) => (
              <li key={v.id}>
                <ReviewCard
                  href={`/admin/casas/${v.id}`}
                  kind="Mapa"
                  title={v.name}
                  detail={
                    v.city
                      ? `${v.city} · faltam as coordenadas (Google Maps) para aparecer no mapa`
                      : "Faltam as coordenadas (Google Maps) para aparecer no mapa"
                  }
                />
              </li>
            ))}
          />

          <Queue
            title="Sugestões de bandas"
            empty="Nenhuma sugestão nova."
            items={(suggestions.data ?? []).map((sg) => (
              <li key={sg.id}>
                <ReviewCard
                  href={`/admin/bandas/${sg.band_id}#sugestoes`}
                  kind="Sugestão"
                  title={sg.bands?.name ?? "?"}
                  detail={`${((sg.field ? [sg.field] : sg.fields) as SuggestionField[])
                    .map((t) => SUGGESTION_LABEL[t] ?? t)
                    .join(", ")}: ${sg.value}`}
                />
              </li>
            ))}
          />

          <Queue
            title="Nomes não reconhecidos"
            empty="Nenhum nome pendente da planilha."
            items={(unmatched.data ?? []).map((u) => (
              <li key={u.name}>
                <ReviewCard
                  kind="Planilha"
                  title={u.name}
                  detail="Casa não encontrada na importação"
                />
              </li>
            ))}
          />
        </div>
      </AdminSection>

      <AdminSection title="Dados" id="dados">
        <AdminTables
          tables={[
            { key: "shows", label: "Shows", headers: ["Data", "Casa", "Bandas"], rows: showRows },
            { key: "bandas", label: "Bandas", headers: ["Nome", "Shows"], rows: bandRows },
            { key: "casas", label: "Casas", headers: ["Nome", "Cidade", "Mapa"], rows: venueRows },
          ]}
        />
      </AdminSection>
    </div>
  );
}
