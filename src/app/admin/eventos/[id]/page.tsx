import { notFound } from "next/navigation";
import { AdminForm, DecisionButtons } from "@/components/admin/AdminForm";
import { dayKey, formatShowDateTime, formatShowTime } from "@/lib/dates";
import { requireAdmin } from "@/lib/auth/admin";
import { createServerClient } from "@/lib/supabase/server";

export default async function AdminEvent({ params }: PageProps<"/admin/eventos/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const db = await createServerClient();
  const { data: e } = await db
    .from("events")
    .select("*, venues(id, name, status), event_bands(position, bands(id, name, status))")
    .eq("id", id)
    .maybeSingle();
  if (!e) notFound();
  const start = new Date(e.starts_at);
  const lineup = [...e.event_bands].sort((a, b) => a.position - b.position);
  const hhmm = formatShowTime(start)
    .replace(/h(\d\d)?$/, (_, m) => `:${m ?? "00"}`)
    .padStart(5, "0");

  return (
    <>
      <p>
        <a href="/admin">← Painel</a>
      </p>
      <h1>
        {e.venues?.name} · {formatShowDateTime(start)}
      </h1>
      <p className="muted">
        Status: {e.review_status}
        {e.canceled_at && " · cancelado"} · origem: {e.source}
      </p>
      <h2>Casa</h2>
      <p>
        <a href={`/admin/casas/${e.venues?.id}`}>{e.venues?.name}</a>{" "}
        {e.venues?.status !== "approved" && "(pendente: aprove antes)"}
      </p>
      <h2>Bandas</h2>
      <ul>
        {lineup.map((eb) => (
          <li key={eb.bands?.id}>
            <a href={`/admin/bandas/${eb.bands?.id}`}>{eb.bands?.name}</a>{" "}
            {eb.bands?.status !== "approved" && "(pendente: aprove antes)"}
          </li>
        ))}
      </ul>

      <DecisionButtons op="event.review" id={e.id} />
      <AdminForm
        op="event.cancel"
        id={e.id}
        hidden={{ canceled: e.canceled_at ? "false" : "true" }}
      >
        <button type="submit" className="text-button">
          {e.canceled_at ? "Desfazer cancelamento" : "Marcar como cancelado"}
        </button>
      </AdminForm>

      <h2>Editar</h2>
      <AdminForm op="event.update" id={e.id}>
        <label>
          Data <input name="date" type="date" defaultValue={dayKey(start)} className="text-input" />
        </label>
        <label>
          Horário <input name="time" type="time" defaultValue={hhmm} className="text-input" />
        </label>
        <label>
          Link dos ingressos{" "}
          <input
            name="ticket_url"
            type="url"
            defaultValue={e.ticket_url ?? ""}
            className="text-input"
          />
        </label>
        <label>
          Preço mínimo (R$){" "}
          <input
            name="price_min"
            inputMode="decimal"
            defaultValue={e.price_min ?? ""}
            className="text-input"
          />
        </label>
        <label>
          Preço máximo (R$){" "}
          <input
            name="price_max"
            inputMode="decimal"
            defaultValue={e.price_max ?? ""}
            className="text-input"
          />
        </label>
        <label className="checkbox">
          <input name="is_free" type="checkbox" defaultChecked={e.is_free} /> Grátis
        </label>
        <button type="submit" className="text-button primary">
          Salvar alterações
        </button>
      </AdminForm>
    </>
  );
}
