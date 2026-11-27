"use client";

import dynamic from "next/dynamic";

// Client-only: the date/time pickers read the clock, which Cache Components forbids while prerendering.
export const SubmitFormLazy = dynamic(() => import("./SubmitForm").then((m) => m.SubmitForm), {
  ssr: false,
  loading: () => <p className="muted">Carregando formulário…</p>,
});
