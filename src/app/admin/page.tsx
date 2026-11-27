import Link from "next/link";
import { formatShowDateTime } from "@/lib/dates";
import { requireAdmin } from "@/lib/auth/admin";
import { createServerClient } from "@/lib/supabase/server";
import { signOut } from "./actions";

function Queue({
  title,
  empty,
  children,
  count,
}: {
  title: string;
  empty: string;
  count: number;
  children: React.ReactNode;
}) {
  const id = `q-${title.toLowerCase().replace(/[^a-z]+/g, "-")}`;
  return (
    <section aria-labelledby={id} className="queue">
      <h2 id={id}>
        {title} <span className="muted">({count})</span>
      </h2>
      {count === 0 ? <p className="muted">{empty}</p> : <ul className="queue-list">{children}</ul>}
    </section>
  );
}

export default async function AdminHome() {
  const { email } = await requireAdmin();
  const db = await createServerClient();
  const [events, bands, venues, unplaced, unmatched] = await Promise.all([
    db
      .from("events")
      .select("id, starts_at, venues(name, status), event_bands(position, bands(name, status))")
      .eq("review_status", "pending")
      .order("starts_at"),
    db.from("bands").select("id, name").eq("status", "pending").order("created_at"),
    db.from("venues").select("id, name").eq("status", "pending").order("created_at"),
    db.from("venues").select("id, name").eq("status", "approved").is("map_x", null).order("name"),
    db.from("unmatched_venues").select("name, first_seen").order("first_seen"),
  ]);

  return (
    <>
      <div className="panel-head">
        <h1>Painel</h1>
        <form action={signOut}>
          <button type="submit" className="close-button">
            Sair
          </button>
        </form>
      </div>
      <p className="muted">
        Entrou como <strong>{email}</strong>
      </p>

      <Queue title="Shows pendentes" empty="Nada para revisar." count={events.data?.length ?? 0}>
        {events.data?.map((e) => (
          <li key={e.id}>
            <Link href={`/admin/eventos/${e.id}`}>
              {e.venues?.name} · {formatShowDateTime(new Date(e.starts_at))}
            </Link>
            <span className="muted">
              {" "}
              {[...e.event_bands]
                .sort((a, b) => a.position - b.position)
                .map((eb) => eb.bands?.name + (eb.bands?.status === "pending" ? " (nova)" : ""))
                .join(" + ")}
              {e.venues?.status === "pending" && " · casa nova"}
            </span>
          </li>
        ))}
      </Queue>

      <Queue title="Bandas pendentes" empty="Nenhuma banda nova." count={bands.data?.length ?? 0}>
        {bands.data?.map((b) => (
          <li key={b.id}>
            <Link href={`/admin/bandas/${b.id}`}>{b.name}</Link>
          </li>
        ))}
      </Queue>

      <Queue title="Casas pendentes" empty="Nenhuma casa nova." count={venues.data?.length ?? 0}>
        {venues.data?.map((v) => (
          <li key={v.id}>
            <Link href={`/admin/casas/${v.id}`}>{v.name}</Link>
          </li>
        ))}
      </Queue>

      <Queue
        title="Casas sem posição"
        empty="Todas as casas estão no mapa."
        count={unplaced.data?.length ?? 0}
      >
        {unplaced.data?.map((v) => (
          <li key={v.id}>
            <Link href={`/admin/casas/${v.id}`}>{v.name}</Link>
          </li>
        ))}
      </Queue>

      <Queue
        title="Nomes não reconhecidos"
        empty="Nenhum nome pendente da planilha."
        count={unmatched.data?.length ?? 0}
      >
        {unmatched.data?.map((u) => (
          <li key={u.name}>{u.name}</li>
        ))}
      </Queue>
    </>
  );
}
