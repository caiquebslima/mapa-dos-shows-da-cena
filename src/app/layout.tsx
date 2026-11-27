import type { Metadata } from "next";
import Link from "next/link";
import { Peralta } from "next/font/google";
import { themeScript } from "@/components/theme/theme-script";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import "@/styles/theme.css";

// Peralta for everything (Caique, 2026-11-27). One weight (400); bold text is synthesized by the browser.
const peralta = Peralta({
  weight: "400",
  subsets: ["latin", "latin-ext"],
  display: "swap",
  variable: "--font-peralta",
});

export const metadata: Metadata = {
  title: "Mapa dos Shows da Cena",
  description: "Mapa ilustrado das casas independentes da Grande São Paulo e seus próximos shows.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR" className={peralta.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <header className="site-header">
          <Link href="/" className="site-title">
            Mapa dos Shows da Cena
          </Link>
          <nav aria-label="Principal" className="site-nav">
            <Link href="/bandas">Bandas</Link>
            <Link href="/enviar">Enviar show</Link>
          </nav>
          <ThemeToggle />
        </header>
        {children}
      </body>
    </html>
  );
}
