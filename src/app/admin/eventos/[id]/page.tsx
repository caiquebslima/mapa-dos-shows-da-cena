import { notFound } from "next/navigation";
import Link from "next/link";
import { AdminForm, DecisionButtons } from "@/components/admin/AdminForm";
import { LineupEditor } from "@/components/admin/LineupEditor";
import { AdminPageHeader, AdminSection, type Status } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Req, RequiredNote } from "@/components/forms/required";
import { dayKey, formatShowDateTime, formatShowTime } from "@/lib/dates";
import { requireAdmin } from "@/lib/auth/admin";
import { createServerClient } from "@/lib/supabase/server";

export default async function AdminEvent({ params }: PageProps<"/admin/eventos/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const db = await createServerClient();
  const [{ data: e }, { data: allBands }] = await Promise.all([
    db
      .from("events")
      .select("*, venues(id, name, status), event_bands(position, bands(id, name, status))")
      .eq("id", id)
      .maybeSingle(),
    // Suggestions for the lineup editor.
    db.from("bands").select("id, name").neq("status", "rejected").order("name"),
  ]);
  if (!e) notFound();
  const start = new Date(e.starts_at);
  const lineup = [...e.event_bands].sort((a, b) => a.position - b.position);
  const hhmm = formatShowTime(start)
    .replace(/h(\d\d)?$/, (_, m) => `:${m ?? "00"}`)
    .padStart(5, "0");

  const meta = [e.canceled_at && "Cancelado", `Origem: ${e.source}`].filter(Boolean).join(" · ");
  return (
    <>
      <AdminPageHeader
        title={`${e.venues?.name ?? "?"} · ${formatShowDateTime(start)}`}
        status={e.review_status as Status}
        meta={meta}
      />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <AdminSection title="Revisão" id="revisao">
          <div className="flex flex-col gap-5">
            <div>
              <h3 className="mb-1 text-sm font-bold text-muted-foreground uppercase">Casa</h3>
              <p>
                <Link
                  className="underline underline-offset-4"
                  href={`/admin/casas/${e.venues?.id}`}
                >
                  {e.venues?.name}
                </Link>
                {e.venues?.status !== "approved" && (
                  <span className="text-(--reject)"> · pendente: aprove antes</span>
                )}
              </p>
            </div>
            <div>
              <h3 className="mb-1 text-sm font-bold text-muted-foreground uppercase">Bandas</h3>
              <ul className="flex flex-col gap-1">
                {lineup.map((eb) => (
                  <li key={eb.bands?.id}>
                    <Link
                      className="underline underline-offset-4"
                      href={`/admin/bandas/${eb.bands?.id}`}
                    >
                      {eb.bands?.name}
                    </Link>
                    {eb.bands?.status !== "approved" && (
                      <span className="text-(--reject)"> · pendente: aprove antes</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
            <DecisionButtons op="event.review" id={e.id} />
            <AdminForm
              op="event.cancel"
              id={e.id}
              hidden={{ canceled: e.canceled_at ? "false" : "true" }}
              className="flex flex-col gap-2"
            >
              <Button type="submit" variant="outline" className="self-start">
                {e.canceled_at ? "Desfazer cancelamento" : "Marcar como cancelado"}
              </Button>
            </AdminForm>
          </div>
        </AdminSection>

        <AdminSection title="Editar" id="editar">
          <AdminForm op="event.update" id={e.id}>
            <RequiredNote />
            <label>
              <span>
                Data <Req />
              </span>
              <input
                name="date"
                type="date"
                required
                defaultValue={dayKey(start)}
                className="text-input"
              />
            </label>
            <label>
              <span>
                Horário <Req />
              </span>
              <input name="time" type="time" required defaultValue={hhmm} className="text-input" />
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
            <Button type="submit" className="self-start">
              Salvar alterações
            </Button>
          </AdminForm>
        </AdminSection>
      </div>

      <AdminSection title="Bandas" id="bandas" className="mt-6">
        <LineupEditor
          eventId={e.id}
          lineup={lineup.flatMap((eb) =>
            eb.bands ? [{ id: eb.bands.id, name: eb.bands.name }] : [],
          )}
          bands={allBands ?? []}
        />
      </AdminSection>
    </>
  );
}
