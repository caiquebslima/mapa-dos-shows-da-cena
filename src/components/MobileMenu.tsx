"use client";

import Link from "next/link";
import { useState } from "react";
import { InfoIcon, MenuIcon, MusicIcon, PlusIcon, SpeakerIcon } from "lucide-react";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useCurrentUf } from "@/lib/hooks/useCurrentUf";
import { DEFAULT_UF, submitPath, venuesPath, type Uf } from "@/lib/states";

/** Phones: one "Menu" button for the header's actions (bands, venues, sending a show, the theme), so
 * the title fits; the agenda keeps its own tab on the map. Reads the state from the path, so the
 * layout renders it inside Suspense, with São Paulo's links as the fallback. */
export function MobileMenu() {
  return <MobileMenuView uf={useCurrentUf().uf} />;
}

export function MobileMenuView({ uf = DEFAULT_UF }: { uf?: Uf }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const item =
    "flex min-h-11 items-center gap-3 rounded-sm px-3 font-bold no-underline hover:bg-muted";
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="icon" className="size-11" aria-label="Menu">
          <MenuIcon aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="doodle flex w-60 flex-col gap-1 bg-background p-2">
        <nav aria-label="Menu" className="flex flex-col gap-1">
          <Link href="/bandas" className={item} onClick={close}>
            <MusicIcon aria-hidden className="size-5" /> Bandas
          </Link>
          <Link href={venuesPath(uf)} className={item} onClick={close}>
            <SpeakerIcon aria-hidden className="size-5" /> Casas
          </Link>
          <Link href={submitPath(uf)} className={item} onClick={close}>
            <PlusIcon aria-hidden className="size-5" /> Enviar show
          </Link>
          <Link href="/sobre" className={item} onClick={close}>
            <InfoIcon aria-hidden className="size-5" /> Sobre
          </Link>
        </nav>
        <div className="mt-1 border-t border-dashed border-muted-foreground/40 pt-2">
          <ThemeToggle withLabel />
        </div>
      </PopoverContent>
    </Popover>
  );
}
