"use client";

import { useId, useState, useSyncExternalStore } from "react";
import { CalendarPlusIcon, ChevronDownIcon } from "lucide-react";
import { trackAttrs } from "@/lib/track";
import { Button } from "@/components/ui/button";

type Platform = "apple" | "android" | "other";

/** A guess from the browser: iPhone, iPad and Mac get the .ics (the system's "Add to Calendar";
 * iPads report themselves as Macs, which is fine here), Android gets Google Calendar. */
function detect(): Platform {
  const ua = navigator.userAgent;
  if (/Android/i.test(ua)) return "android";
  if (/iPhone|iPad|iPod|Macintosh/i.test(ua)) return "apple";
  return "other";
}

const noop = () => () => {};

/** "Adicionar à agenda": one tap on Apple and Android devices, a choice elsewhere. "Outras opções"
 * always offers both, since the device guess can be wrong (an iPhone that lives in Google Calendar).
 * The guess happens in the browser, so the page itself stays static and cached. */
export function AddToCalendar({ icsHref, googleHref }: { icsHref: string; googleHref: string }) {
  // null on the server and while hydrating: show the neutral menu until we know the device.
  const platform = useSyncExternalStore<Platform | null>(noop, detect, () => null);
  const [open, setOpen] = useState(false);
  const menuId = useId();

  const ics = (
    <a
      href={icsHref}
      {...trackAttrs("calendar_added", { kind: "ics" })}
      className="inline-flex min-h-11 items-center underline underline-offset-4"
    >
      Apple / Outlook (.ics)
    </a>
  );
  const google = (
    <a
      href={googleHref}
      {...trackAttrs("calendar_added", { kind: "google" })}
      target="_blank"
      rel="noopener"
      className="inline-flex min-h-11 items-center underline underline-offset-4"
    >
      Google Agenda
    </a>
  );
  const direct = platform === "apple" ? icsHref : platform === "android" ? googleHref : null;

  return (
    <div className="flex flex-col items-start gap-1">
      {direct ? (
        <div className="flex flex-wrap items-center gap-x-4">
          <Button asChild variant="outline" size="lg">
            <a
              href={direct}
              {...trackAttrs("calendar_added", { kind: platform === "apple" ? "ics" : "google" })}
              {...(platform === "android" ? { target: "_blank", rel: "noopener" } : {})}
            >
              <CalendarPlusIcon aria-hidden /> Adicionar à agenda
            </a>
          </Button>
          <button
            type="button"
            aria-expanded={open}
            aria-controls={menuId}
            onClick={() => setOpen(!open)}
            className="inline-flex min-h-11 items-center gap-1 text-sm underline-offset-4 hover:underline"
          >
            Outras opções
            <ChevronDownIcon aria-hidden className={open ? "size-4 rotate-180" : "size-4"} />
          </button>
        </div>
      ) : (
        <Button
          variant="outline"
          size="lg"
          aria-expanded={open}
          aria-controls={menuId}
          onClick={() => setOpen(!open)}
        >
          <CalendarPlusIcon aria-hidden /> Adicionar à agenda
          <ChevronDownIcon aria-hidden className={open ? "rotate-180" : undefined} />
        </Button>
      )}
      <ul id={menuId} hidden={!open} className="flex flex-col gap-0 pl-1 text-sm">
        <li>{google}</li>
        <li>{ics}</li>
      </ul>
    </div>
  );
}
