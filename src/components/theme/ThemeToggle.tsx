"use client";

import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { themeAfterToggle, type Theme } from "./theme-choice";

const listeners = new Set<() => void>();

const systemTheme = (): Theme =>
  matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";

function effectiveTheme(): Theme {
  const chosen = document.documentElement.getAttribute("data-theme");
  return chosen === "light" || chosen === "dark" ? chosen : systemTheme();
}

/** Applies a choice everywhere it matters: our CSS (data-theme), the browser's own colors (the
 * color-scheme meta) and, with `save`, localStorage. null = follow the OS. */
function applyTheme(choice: Theme | null, save: boolean) {
  const root = document.documentElement;
  if (choice) root.setAttribute("data-theme", choice);
  else root.removeAttribute("data-theme");
  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  if (meta) meta.content = choice ?? "light dark";
  if (save)
    try {
      if (choice) localStorage.setItem("theme", choice);
      else localStorage.removeItem("theme");
    } catch {
      // Storage unavailable (private mode): the choice lasts for this page only.
    }
  listeners.forEach((l) => l());
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  const media = matchMedia("(prefers-color-scheme: dark)");
  media.addEventListener("change", onChange);
  // A choice made in another tab applies here too.
  const onStorage = (e: StorageEvent) => {
    if (e.key !== "theme") return;
    applyTheme(e.newValue === "light" || e.newValue === "dark" ? e.newValue : null, false);
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    media.removeEventListener("change", onChange);
    window.removeEventListener("storage", onStorage);
  };
}

/** The light/dark switch. `withLabel`: a full-width button that also says which theme (the phone menu). */
export function ThemeToggle({ withLabel = false }: { withLabel?: boolean }) {
  // Server snapshot is null: the real theme is only known in the browser.
  const theme = useSyncExternalStore<Theme | null>(subscribe, effectiveTheme, () => null);
  const next: Theme = theme === "dark" ? "light" : "dark";

  // Flips what's on screen; landing back on the OS's own theme means "follow the OS" again.
  const toggle = () => applyTheme(themeAfterToggle(effectiveTheme(), systemTheme()), true);

  const label = next === "light" ? "Mudar para tema claro" : "Mudar para tema escuro";
  if (withLabel)
    return (
      <Button
        variant="outline"
        type="button"
        onClick={toggle}
        disabled={theme === null}
        className="min-h-11 w-full justify-start gap-3"
      >
        <span aria-hidden="true">{next === "light" ? "☀" : "☾"}</span>
        {next === "light" ? "Tema claro" : "Tema escuro"}
      </Button>
    );
  return (
    <Button
      variant="outline"
      size="icon"
      type="button"
      onClick={toggle}
      aria-label={label}
      disabled={theme === null}
    >
      <span aria-hidden="true">{next === "light" ? "☀" : "☾"}</span>
    </Button>
  );
}
