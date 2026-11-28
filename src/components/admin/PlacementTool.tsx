"use client";

import { useActionState, useState, type ReactNode } from "react";
import { adminAction } from "@/app/admin/actions";
import { MAPS, PX_PER_UNIT, type Uf } from "@/components/map/cities";

type Pin = { name: string; x: number; y: number };
const STEP = 0.5; // percent per arrow key press
const MIN_GAP_PX = 24; // WCAG 2.2 target spacing on the rendered map

/** Click (or use arrow keys + Enter) to place a venue's dot; warns when it's crowding another pin. */
export function PlacementTool({
  uf,
  venueId,
  initial,
  others,
  children,
}: {
  /** The venue's state: positions are % of that state's map. */
  uf: Uf;
  venueId: string;
  initial: Pin | null;
  others: Pin[];
  children: ReactNode;
}) {
  const { viewbox: VIEWBOX, widthPx: MAP_WIDTH_PX } = MAPS[uf];
  const [pos, setPos] = useState<{ x: number; y: number } | null>(
    initial ? { x: initial.x, y: initial.y } : null,
  );
  const [state, action, pending] = useActionState(adminAction, null);

  const tooClose = pos
    ? others.filter(
        (o) =>
          Math.hypot(((o.x - pos.x) / 100) * VIEWBOX.w, ((o.y - pos.y) / 100) * VIEWBOX.h) *
            PX_PER_UNIT <
          MIN_GAP_PX,
      )
    : [];

  const clamp = (n: number) => Math.min(100, Math.max(0, Math.round(n * 100) / 100));

  function onKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    const p = pos ?? { x: 50, y: 50 };
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-STEP, 0],
      ArrowRight: [STEP, 0],
      ArrowUp: [0, -STEP],
      ArrowDown: [0, STEP],
    };
    if (moves[e.key]) {
      e.preventDefault();
      setPos({ x: clamp(p.x + moves[e.key][0]), y: clamp(p.y + moves[e.key][1]) });
    } else if (e.key === "Enter" && pos) {
      e.preventDefault();
      e.currentTarget.closest("form")?.requestSubmit();
    }
  }

  return (
    <form action={action} className="placement">
      <input type="hidden" name="op" value="venue.position" />
      <input type="hidden" name="id" value={venueId} />
      <input type="hidden" name="x" value={pos?.x ?? ""} />
      <input type="hidden" name="y" value={pos?.y ?? ""} />
      <div className="map-viewport">
        <div
          role="application"
          aria-label="Posicionar no mapa: clique, ou use as setas e Enter para salvar"
          aria-describedby="placement-position"
          tabIndex={0}
          className="map-canvas placement-canvas"
          style={{ width: MAP_WIDTH_PX }}
          onKeyDown={onKeyDown}
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            setPos({
              x: clamp(((e.clientX - r.left) / r.width) * 100),
              y: clamp(((e.clientY - r.top) / r.height) * 100),
            });
          }}
        >
          {children}
          {others.map((o) => (
            <span
              key={o.name}
              className="pin-ghost"
              style={{ left: `${o.x}%`, top: `${o.y}%` }}
              title={o.name}
              aria-hidden="true"
            />
          ))}
          {pos && (
            <span
              data-preview
              className="pin-preview"
              style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
              aria-hidden="true"
            />
          )}
        </div>
      </div>
      <p id="placement-position" className="muted" aria-live="polite">
        {pos ? `Posição: ${pos.x}% × ${pos.y}%` : "Ainda sem posição."}
        {tooClose.length > 0 &&
          ` Muito perto de ${tooClose.map((o) => o.name).join(", ")}: no celular os pontos vão se sobrepor.`}
      </p>
      <button type="submit" className="text-button primary" disabled={!pos || pending}>
        Salvar posição
      </button>
      {state && (
        <p role={state.ok ? "status" : "alert"} className={state.ok ? "notice" : "form-error"}>
          {state.message}
        </p>
      )}
    </form>
  );
}
