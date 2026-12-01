"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import Script from "next/script";
import { LoaderCircleIcon } from "lucide-react";
import { submitEvent } from "@/app/enviar/actions";
import { Button } from "@/components/ui/button";
import { RequiredNote } from "@/components/forms/required";
import { DatePicker } from "@/components/ui/date-picker";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MAPS } from "@/components/map/cities";
import { DEFAULT_UF, isUf, UFS, type Uf } from "@/lib/states";
import { Input } from "@/components/ui/input";
import { BandPicker, bandValue, type Option } from "./BandPicker";
import { Field } from "./Field";
import { NEW_VENUE, VenuePicker, type VenueOption } from "./VenuePicker";
import { typedTime } from "@/lib/dates";
import { track } from "@/lib/analytics";

type Props = { venues: VenueOption[]; bands: Option[]; today: string; turnstileSiteKey: string };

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
  const ids = useId();
  const [venue, setVenue] = useState<string | null>(null);
  const [newVenueName, setNewVenueName] = useState("");
  // The map the visitor came from (the header's "Enviar show" adds ?uf=rj): its state is preselected.
  const [newVenueState, setNewVenueState] = useState(() => {
    const uf = new URLSearchParams(location.search).get("uf");
    return isUf(uf) ? uf : DEFAULT_UF;
  });
  const [date, setDate] = useState<string | null>(null);
  const [time, setTime] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const started = useRef(false);
  // The toast shown after a show is sent; `n` makes a repeat message announce again.
  const [toast, setToast] = useState<{ text: string; n: number } | null>(null);
  const [sending, setSending] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const token = useRef("");
  const widget = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | undefined>(undefined);

  // Typed times settle into "HH:MM" once the typing pauses ("19" -> "19:00"), not on every key, so
  // the "1" of "19" isn't turned into "01:00".
  useEffect(() => {
    const t = setTimeout(() => setTime((cur) => typedTime(cur) ?? cur), 800);
    return () => clearTimeout(t);
  }, [time]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(t);
  }, [toast]);

  /** Empties the form for the next show (the new venue's state stays: it's likely the same). */
  function resetForm() {
    formRef.current?.reset();
    setVenue(null);
    setNewVenueName("");
    setDate(null);
    setTime("");
    setSelected([]);
    setErrors({});
    started.current = false;
  }

  const labelOf = (value: string) =>
    value.startsWith("new:")
      ? value.slice(4)
      : (bands.find((b) => bandValue(b) === value)?.name ?? value);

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
    const payload = {
      venue:
        venue === NEW_VENUE
          ? {
              kind: "new",
              name: String(form.get("venue_name") ?? ""),
              instagram: String(form.get("venue_instagram") ?? "") || undefined,
              address: String(form.get("venue_address") ?? "") || undefined,
              state: newVenueState.toUpperCase(),
              city: String(form.get("venue_city") ?? "") || undefined,
            }
          : venue
            ? { kind: "existing", id: venue }
            : undefined,
      date: date ?? "",
      time: typedTime(time) ?? time,
      bands: selected.map((v) =>
        v.startsWith("new:")
          ? { kind: "new", name: v.slice(4) }
          : { kind: "existing", id: v.slice(3) },
      ),
      ticket_url: String(form.get("ticket_url") ?? "") || undefined,
      turnstileToken: token.current || String(form.get("cf-turnstile-response") ?? ""),
    };
    if (sending) return;
    setSending(true);
    try {
      const res = await submitEvent(payload);
      if (res.ok) {
        resetForm();
        setToast((cur) => ({
          text:
            res.status === "approved"
              ? "Publicado! Já está no mapa."
              : "Recebido! Vai aparecer depois da aprovação.",
          n: (cur?.n ?? 0) + 1,
        }));
      } else {
        setErrors(res.errors);
        track("submission_failed", { fields: Object.keys(res.errors).join(",") });
      }
    } catch {
      setErrors({ form: "Não deu para enviar agora. Tente de novo em instantes." });
    } finally {
      setSending(false);
    }
    window.turnstile?.reset(widgetId.current);
    token.current = "";
  }

  const id = (name: string) => `${ids}-${name}`;
  return (
    <form
      ref={formRef}
      onSubmit={onSubmit}
      // The first touch of any field; the next one counts again after a send resets the form.
      onFocus={() => {
        if (started.current) return;
        started.current = true;
        track("submission_started");
      }}
      noValidate
      aria-busy={sending}
      className="flex flex-col gap-5"
    >
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        onReady={renderCaptcha}
      />
      <RequiredNote />
      {errors.form && (
        <p role="alert" className="doodle-alt p-3 font-bold text-destructive">
          {errors.form}
        </p>
      )}

      <Field label="Casa" id={id("venue")} error={errors.venue} required>
        <VenuePicker
          id={id("venue")}
          venues={venues}
          value={venue}
          onChange={(v, typedName) => {
            setVenue(v);
            if (v === NEW_VENUE && typedName) setNewVenueName(typedName);
          }}
          invalid={!!errors.venue}
        />
      </Field>

      {venue === NEW_VENUE && (
        <fieldset className="doodle-alt flex flex-col gap-4 p-4">
          <legend className="px-1 font-bold">Casa nova (vai para aprovação)</legend>
          <Field label="Nome da casa" id={id("venue-name")} required>
            <Input
              id={id("venue-name")}
              name="venue_name"
              required
              maxLength={80}
              value={newVenueName}
              onChange={(e) => setNewVenueName(e.target.value)}
            />
          </Field>
          <Field label="Estado" id={id("venue-state")} required>
            <Select value={newVenueState} onValueChange={(uf) => setNewVenueState(uf as Uf)}>
              <SelectTrigger id={id("venue-state")} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {UFS.map((uf) => (
                  <SelectItem key={uf} value={uf}>
                    {MAPS[uf].name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Cidade" id={id("venue-city")}>
            <Input
              id={id("venue-city")}
              name="venue_city"
              maxLength={80}
              autoComplete="off"
              placeholder={MAPS[newVenueState].capital.name}
            />
          </Field>
          <Field label="Endereço" id={id("venue-address")} hint="Rua e número, se souber.">
            <Input
              id={id("venue-address")}
              name="venue_address"
              maxLength={200}
              autoComplete="off"
              placeholder="Rua Aparecida, 737"
            />
          </Field>
          <Field label="Instagram da casa" id={id("venue-ig")}>
            <Input
              id={id("venue-ig")}
              name="venue_instagram"
              type="url"
              placeholder="https://instagram.com/…"
            />
          </Field>
        </fieldset>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Data" id={id("date")} error={errors.date} required>
          <DatePicker
            id={id("date")}
            // The label and the button's own text ("Escolher data" or the date), so the name
            // includes what it shows (WCAG 2.5.3).
            aria-labelledby={`${id("date")}-label ${id("date")}`}
            aria-invalid={!!errors.date}
            min={today}
            value={date}
            onChange={setDate}
            className="w-full"
          />
        </Field>
        <Field label="Horário" id={id("time")} error={errors.time} hint="Ex.: 19 ou 19:30" required>
          {/* Text, not type="time": that one shows AM/PM on 12-hour devices. */}
          <Input
            id={id("time")}
            inputMode="numeric"
            autoComplete="off"
            required
            maxLength={5}
            placeholder="21:00"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            onBlur={() => setTime((cur) => typedTime(cur) ?? cur)}
            aria-invalid={!!errors.time}
          />
        </Field>
      </div>

      <Field label="Bandas" id={id("bands")} error={errors.bands} required>
        <BandPicker
          id={id("bands")}
          bands={bands}
          selected={selected}
          onChange={setSelected}
          labelOf={labelOf}
          invalid={!!errors.bands}
        />
      </Field>

      <Field label="Link dos ingressos" id={id("ticket")} error={errors.ticket_url}>
        <Input
          id={id("ticket")}
          name="ticket_url"
          type="url"
          placeholder="https://…"
          aria-invalid={!!errors.ticket_url}
        />
      </Field>

      {/* Price (price_min, price_max, is_free) stays in the schema but isn't asked for yet. */}
      <div ref={widget} className="min-h-16" />
      <Button
        type="submit"
        size="lg"
        disabled={sending}
        className="doodle-alt pencil-shadow w-full sm:w-auto"
      >
        {sending && <LoaderCircleIcon aria-hidden className="animate-spin" />}
        {sending ? "Enviando…" : "Enviar show"}
      </Button>
      <p className="text-sm text-muted-foreground">
        Não pedimos nome nem e-mail.{" "}
        <Link href="/sobre#privacidade" className="underline underline-offset-4">
          O que guardamos
        </Link>
      </p>
      {/* The toast: always in the page, so screen readers announce what's put in it. */}
      <div
        role="status"
        className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex justify-center"
      >
        {toast && (
          <p
            key={toast.n}
            className="doodle pencil-shadow pointer-events-auto bg-background px-4 py-3 font-bold"
          >
            {toast.text}
          </p>
        )}
      </div>
    </form>
  );
}
