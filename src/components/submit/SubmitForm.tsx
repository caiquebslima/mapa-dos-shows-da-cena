"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import Script from "next/script";
import { CheckIcon, ChevronsUpDownIcon, PlusIcon, XIcon } from "lucide-react";
import { submitEvent } from "@/app/enviar/actions";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { Req, RequiredNote } from "@/components/forms/required";
import { DatePicker } from "@/components/ui/date-picker";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DEFAULT_UF, isUf, MAPS, UFS, type Uf } from "@/components/map/cities";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { typedTime } from "@/lib/dates";
import { MAX_BANDS } from "@/lib/submissions/schema";
import { searchKey } from "@/lib/text";
import { cn } from "@/lib/utils";

type Option = { id: string; name: string };
/** `place`: the venue's city, shown next to its name so same-named venues in different states differ. */
type VenueOption = Option & { place?: string };
type Props = { venues: VenueOption[]; bands: Option[]; today: string; turnstileSiteKey: string };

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

/** Label + control + error, wired for screen readers. */
function Field({
  label,
  id,
  error,
  children,
  hint,
  required,
}: {
  label: string;
  id: string;
  error?: string;
  hint?: string;
  /** Shows the "*" (the control itself says required to screen readers). */
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id} id={`${id}-label`} className="text-base font-bold">
        {label}
        {required && <Req />}
      </Label>
      {children}
      {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-sm font-bold text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

/** Searchable venue list (98+ venues), with a way out when the venue isn't there yet: the typed
 * name goes along, to fill in the new venue's form. */
function VenuePicker({
  id,
  venues,
  value,
  onChange,
  invalid,
}: {
  id: string;
  venues: VenueOption[];
  value: string | null;
  onChange: (v: string, typedName?: string) => void;
  invalid: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const typed = query.trim();
  const current =
    value === NEW_VENUE ? "Minha casa não está na lista" : venues.find((v) => v.id === value)?.name;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-labelledby={`${id}-label`}
          aria-invalid={invalid}
          aria-required
          className="w-full justify-between font-normal"
        >
          <span className={cn("truncate", !current && "text-muted-foreground")}>
            {current ?? "Selecione a casa…"}
          </span>
          <ChevronsUpDownIcon aria-hidden className="opacity-60" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-(--radix-popover-trigger-width) p-0" align="start">
        <Command>
          <CommandInput placeholder="Buscar casa…" value={query} onValueChange={setQuery} />
          <CommandList>
            <CommandEmpty>Nenhuma casa com esse nome.</CommandEmpty>
            <CommandGroup>
              {venues.map((v) => (
                <CommandItem
                  key={v.id}
                  value={`${v.name} ${v.place ?? ""} ${v.id}`}
                  keywords={[searchKey(v.name), searchKey(v.place ?? "")]}
                  onSelect={() => {
                    onChange(v.id);
                    setOpen(false);
                  }}
                >
                  <CheckIcon
                    aria-hidden
                    className={cn(value === v.id ? "opacity-100" : "opacity-0")}
                  />
                  {v.name}
                  {v.place && (
                    <span className="ml-auto text-xs text-muted-foreground">{v.place}</span>
                  )}
                </CommandItem>
              ))}
            </CommandGroup>
            <CommandSeparator alwaysRender />
            {/* forceMount on the group too, or cmdk hides it when no venue matches. */}
            <CommandGroup forceMount>
              <CommandItem
                forceMount
                value="__nova__"
                onSelect={() => {
                  onChange(NEW_VENUE, typed);
                  setOpen(false);
                }}
              >
                <PlusIcon aria-hidden />
                {typed ? (
                  <span>Adicionar &quot;{typed}&quot; para aprovação</span>
                ) : (
                  "Minha casa não está na lista"
                )}
              </CommandItem>
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

/** Picks up to 20 bands: search the known ones, or add a name as a new band (goes to approval). */
function BandPicker({
  id,
  bands,
  selected,
  onChange,
  labelOf,
  invalid,
}: {
  id: string;
  bands: Option[];
  selected: string[];
  onChange: (next: string[]) => void;
  labelOf: (value: string) => string;
  invalid: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const full = selected.length >= MAX_BANDS;
  const typed = query.trim();
  const exists = bands.some((b) => searchKey(b.name) === searchKey(typed));

  function add(value: string) {
    if (full || selected.includes(value)) return;
    onChange([...selected, value]);
    setQuery("");
  }

  return (
    <div className="flex flex-col gap-2">
      {selected.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Bandas escolhidas">
          {selected.map((v, i) => (
            <li
              key={v}
              className={cn(
                "flex items-center gap-1 bg-background py-0.5 pr-0.5 pl-3 text-sm",
                i % 2 ? "doodle" : "doodle-alt",
              )}
            >
              {labelOf(v)}
              {v.startsWith("new:") && (
                <span className="text-xs text-muted-foreground">(nova)</span>
              )}
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-8"
                aria-label={`Remover ${labelOf(v)}`}
                onClick={() => onChange(selected.filter((s) => s !== v))}
              >
                <XIcon aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            id={id}
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            aria-labelledby={`${id}-label`}
            aria-invalid={invalid}
            aria-required
            disabled={full}
            className="w-full justify-between font-normal"
          >
            <span className="text-muted-foreground">
              {full
                ? "Máximo de 20 bandas"
                : selected.length
                  ? "Adicionar outra banda"
                  : "Adicionar banda"}
            </span>
            <PlusIcon aria-hidden className="opacity-60" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-(--radix-popover-trigger-width) p-0" align="start">
          <Command>
            <CommandInput placeholder="Nome da banda…" value={query} onValueChange={setQuery} />
            <CommandList>
              <CommandEmpty>Nenhuma banda com esse nome.</CommandEmpty>
              {typed && !exists && (
                // forceMount on the group too, or cmdk hides it when no band matches.
                <CommandGroup forceMount>
                  <CommandItem
                    forceMount
                    value={`__new__${typed}`}
                    onSelect={() => add(`new:${typed}`)}
                  >
                    <PlusIcon aria-hidden /> Adicionar &quot;{typed}&quot; como banda nova
                  </CommandItem>
                </CommandGroup>
              )}
              <CommandGroup>
                {bands.map((b) => (
                  <CommandItem
                    key={b.id}
                    value={b.name}
                    keywords={[searchKey(b.name)]}
                    disabled={selected.includes(bandValue(b))}
                    onSelect={() => add(bandValue(b))}
                  >
                    <CheckIcon
                      aria-hidden
                      className={cn(selected.includes(bandValue(b)) ? "opacity-100" : "opacity-0")}
                    />
                    {b.name}
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      <p role="status" className="text-sm text-muted-foreground">
        {full ? "Máximo de 20 bandas por show" : ""}
      </p>
    </div>
  );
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
  const [result, setResult] = useState<"pending" | "approved" | null>(null);
  const [sending, setSending] = useState(false);
  const token = useRef("");
  const widget = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | undefined>(undefined);

  // Typed times settle into "HH:MM" once the typing pauses ("19" -> "19:00"), not on every key, so
  // the "1" of "19" isn't turned into "01:00".
  useEffect(() => {
    const t = setTimeout(() => setTime((cur) => typedTime(cur) ?? cur), 800);
    return () => clearTimeout(t);
  }, [time]);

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
    setSending(true);
    try {
      const res = await submitEvent(payload);
      if (res.ok) return setResult(res.status);
      setErrors(res.errors);
    } catch {
      setErrors({ form: "Não deu para enviar agora. Tente de novo em instantes." });
    } finally {
      setSending(false);
    }
    window.turnstile?.reset(widgetId.current);
    token.current = "";
  }

  if (result)
    return (
      <div role="status" className="doodle pencil-shadow flex flex-col items-start gap-3 p-5">
        <p className="text-lg font-bold">
          {result === "approved"
            ? "Publicado! Já está no mapa."
            : "Recebido! Vai aparecer depois da aprovação."}
        </p>
        <Button variant="outline" onClick={() => location.reload()}>
          Enviar outro show
        </Button>
      </div>
    );

  const id = (name: string) => `${ids}-${name}`;
  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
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
            aria-labelledby={`${id("date")}-label`}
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
        {sending ? "Enviando…" : "Enviar show"}
      </Button>
      <p className="text-sm text-muted-foreground">
        Não pedimos nome nem e-mail.{" "}
        <Link href="/sobre#privacidade" className="underline underline-offset-4">
          O que guardamos
        </Link>
      </p>
    </form>
  );
}
