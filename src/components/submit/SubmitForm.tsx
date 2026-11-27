"use client";

import { useRef, useState } from "react";
import Script from "next/script";
import {
  Combobox,
  ComboboxChip,
  ComboboxChipRemove,
  ComboboxChips,
  ComboboxContent,
  ComboboxCreate,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxValue,
} from "@ui-sdk/react/combobox";
import {
  CalendarDay,
  CalendarGrid,
  CalendarHeading,
  CalendarNext,
  CalendarPrevious,
  CalendarWeekday,
  CalendarWeekdays,
  CalendarWeeks,
  DatePicker,
  DatePickerContent,
  DatePickerInput,
  DatePickerTrigger,
} from "@ui-sdk/react/date-picker";
import { Field, FieldError, FieldLabel } from "@ui-sdk/react/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@ui-sdk/react/select";
import { TimeInput } from "@ui-sdk/react/time-input";
import { submitEvent } from "@/app/enviar/actions";
import { REGION_LIST } from "@/lib/regions";
import { MAX_BANDS } from "@/lib/submissions/schema";

type Option = { id: string; name: string };
type Props = { venues: Option[]; bands: Option[]; today: string; turnstileSiteKey: string };

const NEW_VENUE = "__nova__";
// Band values: "id:<uuid>" for bands we know, "new:<name>" for names typed by the submitter.
const bandValue = (b: Option) => `id:${b.id}`;

declare global {
  interface Window {
    turnstile?: {
      render: (
        el: HTMLElement,
        opts: { sitekey: string; callback: (token: string) => void },
      ) => string;
      reset: (id?: string) => void;
    };
  }
}

export function SubmitForm({ venues, bands, today, turnstileSiteKey }: Props) {
  const [venue, setVenue] = useState<string | null>(null);
  const [date, setDate] = useState<string | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [newBands, setNewBands] = useState<string[]>([]);
  const [isFree, setIsFree] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [done, setDone] = useState(false);
  const [sending, setSending] = useState(false);
  const [limitNote, setLimitNote] = useState("");
  const token = useRef("");
  const widget = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | undefined>(undefined);

  const labelOf = (value: string) =>
    value.startsWith("new:")
      ? value.slice(4)
      : (bands.find((b) => bandValue(b) === value)?.name ?? value);

  function changeBands(next: string[]) {
    setSelected(next.slice(0, MAX_BANDS));
    setLimitNote(next.length >= MAX_BANDS ? "Máximo de 20 bandas por show" : "");
  }

  function renderCaptcha() {
    if (widget.current && window.turnstile && !widgetId.current)
      widgetId.current = window.turnstile.render(widget.current, {
        sitekey: turnstileSiteKey,
        callback: (t) => (token.current = t),
      });
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const num = (key: string) => {
      const v = String(form.get(key) ?? "").trim();
      return v === "" ? undefined : Number(v.replace(",", "."));
    };
    const payload = {
      venue:
        venue === NEW_VENUE
          ? {
              kind: "new",
              name: String(form.get("venue_name") ?? ""),
              region: String(form.get("venue_region") ?? ""),
              instagram: String(form.get("venue_instagram") ?? "") || undefined,
            }
          : venue
            ? { kind: "existing", id: venue }
            : undefined,
      date: date ?? "",
      time: time ?? "",
      bands: selected.map((v) =>
        v.startsWith("new:")
          ? { kind: "new", name: v.slice(4) }
          : { kind: "existing", id: v.slice(3) },
      ),
      ticket_url: String(form.get("ticket_url") ?? "") || undefined,
      price_min: isFree ? undefined : num("price_min"),
      price_max: isFree ? undefined : num("price_max"),
      is_free: isFree,
      turnstileToken: token.current || String(form.get("cf-turnstile-response") ?? ""),
    };
    setSending(true);
    const result = await submitEvent(payload);
    setSending(false);
    if (result.ok) {
      setDone(true);
      return;
    }
    setErrors(result.errors);
    window.turnstile?.reset(widgetId.current);
    token.current = "";
  }

  if (done)
    return (
      <div role="status" className="notice">
        <p>Recebido! Vai aparecer depois da aprovação.</p>
        <button type="button" className="text-button" onClick={() => location.reload()}>
          Enviar outro show
        </button>
      </div>
    );

  return (
    <form onSubmit={onSubmit} noValidate className="submit-form">
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        onReady={renderCaptcha}
      />
      {errors.form && (
        <p role="alert" className="form-error">
          {errors.form}
        </p>
      )}

      <Field invalid={!!errors.venue}>
        <FieldLabel>Casa</FieldLabel>
        <Select
          value={venue}
          onValueChange={(v) => setVenue(v as string | null)}
          placeholder="Selecione a casa…"
        >
          <SelectTrigger className="select-trigger">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="popup-list">
            {venues.map((v) => (
              <SelectItem key={v.id} value={v.id}>
                {v.name}
              </SelectItem>
            ))}
            <SelectItem value={NEW_VENUE}>Minha casa não está na lista</SelectItem>
          </SelectContent>
        </Select>
        <FieldError match>{errors.venue}</FieldError>
      </Field>

      {venue === NEW_VENUE && (
        <fieldset className="new-venue">
          <legend>Casa nova (vai para aprovação)</legend>
          <Field>
            <FieldLabel>Nome da casa</FieldLabel>
            <input name="venue_name" className="text-input" maxLength={80} />
          </Field>
          <Field>
            <FieldLabel>Região</FieldLabel>
            <Select name="venue_region" placeholder="Escolha a região">
              <SelectTrigger className="select-trigger">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="popup-list">
                {REGION_LIST.map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    {r.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel>Instagram da casa</FieldLabel>
            <input
              name="venue_instagram"
              type="url"
              className="text-input"
              placeholder="https://instagram.com/…"
            />
          </Field>
        </fieldset>
      )}

      <Field invalid={!!errors.date}>
        <FieldLabel>Data</FieldLabel>
        <DatePicker
          locale="pt-BR"
          weekStartsOn={0}
          min={today}
          value={date}
          onValueChange={(v) => setDate(typeof v === "string" ? v : null)}
        >
          <div className="date-row">
            <DatePickerInput className="date-input" />
            <DatePickerTrigger className="icon-button" aria-label="Abrir calendário">
              <span aria-hidden="true">📅</span>
            </DatePickerTrigger>
          </div>
          <DatePickerContent className="calendar-popup">
            <div className="calendar-head">
              <CalendarPrevious className="icon-button" aria-label="Mês anterior">
                <span aria-hidden="true">‹</span>
              </CalendarPrevious>
              <CalendarHeading />
              <CalendarNext className="icon-button" aria-label="Próximo mês">
                <span aria-hidden="true">›</span>
              </CalendarNext>
            </div>
            <CalendarGrid>
              <CalendarWeekdays>{(i) => <CalendarWeekday index={i} />}</CalendarWeekdays>
              <CalendarWeeks>{(cell) => <CalendarDay value={cell.date} />}</CalendarWeeks>
            </CalendarGrid>
          </DatePickerContent>
        </DatePicker>
        <FieldError match>{errors.date}</FieldError>
      </Field>

      <Field invalid={!!errors.time}>
        <FieldLabel>Horário</FieldLabel>
        <TimeInput hourCycle={24} value={time} onValueChange={setTime} className="time-input" />
        <FieldError match>{errors.time}</FieldError>
      </Field>

      <Field invalid={!!errors.bands}>
        <FieldLabel>Bandas</FieldLabel>
        <Combobox
          multiple
          maxSelected={MAX_BANDS}
          value={selected}
          onValueChange={(v) => changeBands(v as string[])}
          itemToLabel={labelOf}
        >
          <ComboboxChips className="chips">
            <ComboboxValue>
              {(state) =>
                (state.value as string[]).map((value, i) => (
                  <ComboboxChip key={value} value={value} className="chip">
                    {state.labels[i]}
                    <ComboboxChipRemove
                      aria-label={`Remover ${state.labels[i]}`}
                      className="chip-remove"
                    >
                      <span aria-hidden="true">×</span>
                    </ComboboxChipRemove>
                  </ComboboxChip>
                ))
              }
            </ComboboxValue>
            <ComboboxInput className="chips-input" placeholder="Digite o nome da banda" />
          </ComboboxChips>
          <ComboboxContent className="popup-list">
            <ComboboxEmpty>Nenhuma banda com esse nome.</ComboboxEmpty>
            <ComboboxList>
              {bands.map((b) => (
                <ComboboxItem key={b.id} value={bandValue(b)} label={b.name}>
                  {b.name}
                </ComboboxItem>
              ))}
              {newBands.map((name) => (
                <ComboboxItem key={`new:${name}`} value={`new:${name}`} label={name}>
                  {name} (nova)
                </ComboboxItem>
              ))}
              <ComboboxCreate
                minLength={1}
                onCreate={(query) => {
                  const name = query.trim();
                  if (selected.length >= MAX_BANDS) {
                    setLimitNote("Máximo de 20 bandas por show");
                    return;
                  }
                  setNewBands((list) => (list.includes(name) ? list : [...list, name]));
                  changeBands([...selected, `new:${name}`]);
                }}
              >
                {(state) => `Adicionar "${state.query}" como banda nova`}
              </ComboboxCreate>
            </ComboboxList>
          </ComboboxContent>
        </Combobox>
        <p role="status" className="muted">
          {limitNote}
        </p>
        <FieldError match>{errors.bands}</FieldError>
      </Field>

      <Field invalid={!!errors.ticket_url}>
        <FieldLabel>Link dos ingressos</FieldLabel>
        <input name="ticket_url" type="url" className="text-input" placeholder="https://…" />
        <FieldError match>{errors.ticket_url}</FieldError>
      </Field>

      <label className="checkbox">
        <input type="checkbox" checked={isFree} onChange={(e) => setIsFree(e.target.checked)} />{" "}
        Show grátis
      </label>
      {!isFree && (
        <div className="price-row">
          <Field invalid={!!errors.price_min}>
            <FieldLabel>Preço mínimo (R$)</FieldLabel>
            <input name="price_min" inputMode="decimal" className="text-input" />
            <FieldError match>{errors.price_min}</FieldError>
          </Field>
          <Field invalid={!!errors.price_max}>
            <FieldLabel>Preço máximo (R$)</FieldLabel>
            <input name="price_max" inputMode="decimal" className="text-input" />
            <FieldError match>{errors.price_max}</FieldError>
          </Field>
        </div>
      )}

      <div ref={widget} className="captcha" />
      <button type="submit" className="text-button primary" disabled={sending}>
        {sending ? "Enviando…" : "Enviar show"}
      </button>
    </form>
  );
}
