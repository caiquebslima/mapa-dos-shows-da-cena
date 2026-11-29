"use client";

import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";

type Theme = "light" | "dark";

const listeners = new Set<() => void>();

function effectiveTheme(): Theme {
  const chosen = document.documentElement.getAttribute("data-theme");
  if (chosen === "light" || chosen === "dark") return chosen;
  return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  const media = matchMedia("(prefers-color-scheme: dark)");
  media.addEventListener("change", onChange);
  return () => {
    listeners.delete(onChange);
    media.removeEventListener("change", onChange);
  };
}

/** The light/dark switch. `withLabel`: a full-width button that also says which theme (the phone menu). */
export function ThemeToggle({ withLabel = false }: { withLabel?: boolean }) {
  // Server snapshot is null: the real theme is only known in the browser.
  const theme = useSyncExternalStore<Theme | null>(subscribe, effectiveTheme, () => null);
  const next: Theme = theme === "dark" ? "light" : "dark";

  function toggle() {
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem("theme", next);
    } catch {
      // Storage unavailable (private mode): the choice lasts for this page only.
    }
    listeners.forEach((l) => l());
  }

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
