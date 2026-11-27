import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="page admin">
      <Suspense fallback={<p>Carregando…</p>}>{children}</Suspense>
    </main>
  );
}
