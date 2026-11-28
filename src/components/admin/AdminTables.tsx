"use client";

import Link from "next/link";
import { useState } from "react";
import { SearchIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { searchKey } from "@/lib/text";
import { StatusBadge, type Status } from "./ui";

export type AdminRow = {
  id: string;
  href: string;
  status: Status;
  /** Cell texts, in the order of the table's headers; the first one links to the edit page. */
  cells: string[];
  /** Text the search matches (names, venue, lineup…). */
  search: string;
  /** Shows only: still to happen. */
  upcoming?: boolean;
};

export type AdminTable = { key: string; label: string; headers: string[]; rows: AdminRow[] };

const PAGE = 50;
type StatusFilter = Status | "all";
type Period = "upcoming" | "past" | "all";

/** Shows, bands and venues in tabs, each a table with search and filters. Rows open the edit page. */
export function AdminTables({ tables }: { tables: AdminTable[] }) {
  const [tab, setTab] = useState(tables[0].key);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [period, setPeriod] = useState<Period>("upcoming");
  const [limit, setLimit] = useState(PAGE);

  const table = tables.find((t) => t.key === tab)!;
  const isShows = table.rows.some((r) => r.upcoming !== undefined);
  const q = searchKey(query);
  const rows = table.rows.filter(
    (r) =>
      (status === "all" || r.status === status) &&
      (!isShows || period === "all" || r.upcoming === (period === "upcoming")) &&
      (!q || searchKey(r.search).includes(q)),
  );
  // Past shows read newest first; everything else keeps the server's order.
  const ordered = isShows && period === "past" ? [...rows].reverse() : rows;

  const select = (key: string) => {
    setTab(key);
    setLimit(PAGE);
  };

  return (
    <div className="flex flex-col gap-4">
      <div role="tablist" aria-label="Tipo de dado" className="flex flex-wrap gap-2">
        {tables.map((t) => (
          <Button
            key={t.key}
            role="tab"
            id={`tab-${t.key}`}
            aria-selected={t.key === tab}
            aria-controls="admin-table-panel"
            variant={t.key === tab ? "default" : "outline"}
            onClick={() => select(t.key)}
          >
            {t.label} <span className="opacity-70">({t.rows.length})</span>
          </Button>
        ))}
      </div>

      <div
        role="tabpanel"
        id="admin-table-panel"
        aria-labelledby={`tab-${tab}`}
        className="flex flex-col gap-3"
      >
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex min-w-56 flex-1 flex-col gap-1 text-sm font-bold">
            Buscar
            <span className="relative">
              <SearchIcon
                aria-hidden
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setLimit(PAGE);
                }}
                placeholder={isShows ? "Casa ou banda" : "Nome"}
                className="text-input pl-9! font-normal"
              />
            </span>
          </label>
          <label className="flex flex-col gap-1 text-sm font-bold">
            Status
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as StatusFilter)}
              className="text-input font-normal"
            >
              <option value="all">Todos</option>
              <option value="pending">Pendentes</option>
              <option value="approved">Aprovados</option>
              <option value="rejected">Rejeitados</option>
            </select>
          </label>
          {isShows && (
            <label className="flex flex-col gap-1 text-sm font-bold">
              Quando
              <select
                value={period}
                onChange={(e) => setPeriod(e.target.value as Period)}
                className="text-input font-normal"
              >
                <option value="upcoming">Próximos</option>
                <option value="past">Passados</option>
                <option value="all">Todos</option>
              </select>
            </label>
          )}
        </div>

        <p className="text-sm text-muted-foreground" aria-live="polite">
          {ordered.length === 1 ? "1 resultado" : `${ordered.length} resultados`}
        </p>

        <div className="overflow-x-auto">
          <table className="w-full min-w-xl border-collapse text-left text-sm">
            <thead>
              <tr className="border-b-2 border-foreground">
                {table.headers.map((h) => (
                  <th key={h} scope="col" className="px-3 py-2 font-bold">
                    {h}
                  </th>
                ))}
                <th scope="col" className="px-3 py-2 font-bold">
                  Status
                </th>
              </tr>
            </thead>
            <tbody>
              {ordered.slice(0, limit).map((r) => (
                <tr
                  key={r.id}
                  className="border-b border-dashed border-muted-foreground/40 hover:bg-muted"
                >
                  {r.cells.map((c, i) => (
                    <td key={i} className="px-3 py-2 align-top">
                      {i === 0 ? (
                        <Link
                          href={r.href}
                          className="inline-flex min-h-11 items-center font-bold underline-offset-4 hover:underline"
                        >
                          {c}
                        </Link>
                      ) : (
                        <span className="inline-flex min-h-11 items-center">{c}</span>
                      )}
                    </td>
                  ))}
                  <td className="px-3 py-2 align-top">
                    <span className="inline-flex min-h-11 items-center">
                      <StatusBadge status={r.status} />
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {ordered.length > limit && (
          <Button variant="outline" className="self-start" onClick={() => setLimit(limit + PAGE)}>
            Mostrar mais {Math.min(PAGE, ordered.length - limit)}
          </Button>
        )}
      </div>
    </div>
  );
}
