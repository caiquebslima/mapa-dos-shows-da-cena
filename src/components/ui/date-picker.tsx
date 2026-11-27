"use client";

import * as React from "react";
import { CalendarDaysIcon } from "lucide-react";
import { ptBR } from "react-day-picker/locale";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

// "YYYY-MM-DD" <-> local Date at midnight (calendar days, no time zone shifts).
const toDate = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const toIso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const label = new Intl.DateTimeFormat("pt-BR", {
  weekday: "short",
  day: "numeric",
  month: "short",
});

type Props = {
  /** Selected day as "YYYY-MM-DD", or null. */
  value: string | null;
  onChange: (value: string | null) => void;
  /** Earliest selectable day, "YYYY-MM-DD". */
  min?: string;
  placeholder?: string;
  id?: string;
  "aria-labelledby"?: string;
  "aria-invalid"?: boolean;
  className?: string;
};

/** Doodle button that opens a pt-BR calendar (weeks start on Sunday). */
export function DatePicker({
  value,
  onChange,
  min,
  placeholder = "Escolher data",
  className,
  ...aria
}: Props) {
  const [open, setOpen] = React.useState(false);
  const selected = value ? toDate(value) : undefined;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" className={cn("justify-start font-normal", className)} {...aria}>
          <CalendarDaysIcon aria-hidden />
          {selected ? label.format(selected).replaceAll(".", "") : placeholder}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="doodle w-auto bg-background p-2" align="start">
        <Calendar
          mode="single"
          locale={ptBR}
          weekStartsOn={0}
          selected={selected}
          defaultMonth={selected ?? (min ? toDate(min) : undefined)}
          disabled={min ? { before: toDate(min) } : undefined}
          onSelect={(d) => {
            onChange(d ? toIso(d) : null);
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}
