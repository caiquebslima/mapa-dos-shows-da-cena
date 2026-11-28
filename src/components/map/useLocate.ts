"use client";

import { useEffect, useState } from "react";
import { MAPS } from "./cities";
import { latLngToMapUnits, type Point } from "./landmarks";
import { START_ZOOM } from "./zoom";
import { STATES, type Uf } from "@/lib/states";

// "Perto de mim": zoom on arrival, closer in Greater SP (venues a few px apart) than in the interior.
const NEAR_CAPITAL_UNITS = 60;
const LOCATE_ZOOM = { capital: 3, interior: 1 };
const LOCATE_NOTE = {
  /** Capital-only maps (Rio, Paraná) count "outside the capital" instead of the state. */
  outside: (uf: Uf) =>
    STATES[uf].capitalOnly
      ? `Você está fora de ${MAPS[uf].capital.name}: mostrando a capital.`
      : `Você está fora de ${STATES[uf].name}: mostrando a capital.`,
  failed: "Não deu para saber onde você está: mostrando a capital.",
};

/** "Perto de mim" for state `uf`'s map: `locate()` asks the browser, then calls `centerOn` with the
 * visitor's spot, or the capital (with `locateNote` saying why) when it can't. */
export function useLocate(uf: Uf, centerOn: (p: Point, zoom: number) => void) {
  const map = MAPS[uf];
  const CAPITAL = map.capital;
  // "Perto de mim": the browser's location, only when tapped, never sent anywhere. Outside São Paulo
  // state, refused or too slow: back to the capital. The state's border (~14 KB) loads on the first tap.
  const [locating, setLocating] = useState(false);
  const [locateNote, setLocateNote] = useState("");
  useEffect(() => {
    if (!locateNote) return;
    const t = setTimeout(() => setLocateNote(""), 6000);
    return () => clearTimeout(t);
  }, [locateNote]);
  const locate = () => {
    if (locating) return;
    const fallback = (note: string) => {
      setLocateNote(note);
      centerOn({ x: CAPITAL.cx, y: CAPITAL.cy }, START_ZOOM);
    };
    if (!("geolocation" in navigator)) return fallback(LOCATE_NOTE.failed);
    setLocating(true);
    setLocateNote("");
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        const [{ insideState }, outline] = await Promise.all([
          import("./outline"),
          import(`./states/${uf}/state-outline.json`).then((m) => m.default as number[][]),
        ]);
        setLocating(false);
        const p = latLngToMapUnits(coords.latitude, coords.longitude, map);
        if (!insideState(p, outline)) return fallback(LOCATE_NOTE.outside(uf));
        const near = Math.hypot(p.x - CAPITAL.cx, p.y - CAPITAL.cy) < NEAR_CAPITAL_UNITS;
        centerOn(p, near ? LOCATE_ZOOM.capital : LOCATE_ZOOM.interior);
      },
      () => {
        setLocating(false);
        fallback(LOCATE_NOTE.failed);
      },
      { enableHighAccuracy: false, timeout: 5000, maximumAge: 10 * 60_000 },
    );
  };
  return { locate, locating, locateNote };
}
