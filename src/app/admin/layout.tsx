import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="admin mx-auto w-full max-w-6xl px-4 pt-4 pb-16 sm:px-6">
      <Suspense fallback={<p>Carregando…</p>}>{children}</Suspense>
    </main>
  );
}
