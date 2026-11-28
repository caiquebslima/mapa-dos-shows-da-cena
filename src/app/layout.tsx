import type { Metadata } from "next";
import Link from "next/link";
import { Roboto } from "next/font/google";
import { themeScript } from "@/components/theme/theme-script";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import "./globals.css";
import "@/styles/theme.css";
import { cn } from "@/lib/utils";
import { MusicIcon, PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { HeaderHeight } from "@/components/HeaderHeight";
import { StateSelect } from "@/components/StateSelect";

// Roboto for everything (Caique, 2026-11-27).
const roboto = Roboto({
  weight: ["400", "700"],
  subsets: ["latin", "latin-ext"],
  display: "swap",
  variable: "--font-roboto",
  // also exposed as Tailwind's --font-sans in globals.css
});

export const metadata: Metadata = {
  title: "Mapa dos Shows da Cena",
  description: "Mapa ilustrado das casas independentes da Grande São Paulo e seus próximos shows.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR" className={cn("font-sans", roboto.variable)} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <header className="site-header">
          {/* Phones: title on top, state right below, left edges lined up. From sm: one line, centered. */}
          <div className="flex flex-col items-start gap-1.5 sm:flex-row sm:items-center sm:gap-3">
            <Link href="/" className="site-title text-xl leading-tight sm:text-2xl">
              Mapa dos Shows da Cena
            </Link>
            <StateSelect />
          </div>
          <nav aria-label="Principal" className="site-nav flex items-center gap-2">
            {/* Phones: icon buttons (named for screen readers); text from tablet width up. */}
            <Button asChild variant="outline" size="sm" className="size-11 px-0 sm:w-auto sm:px-3">
              <Link href="/bandas" aria-label="Bandas">
                <MusicIcon aria-hidden />
                <span className="sr-only sm:not-sr-only">Bandas</span>
              </Link>
            </Button>
            <Button asChild size="sm" className="doodle-alt size-11 px-0 sm:w-auto sm:px-3">
              <Link href="/enviar" aria-label="Enviar show">
                <PlusIcon aria-hidden />
                <span className="sr-only sm:not-sr-only">Enviar show</span>
              </Link>
            </Button>
          </nav>
          <ThemeToggle />
          <HeaderHeight />
        </header>
        {children}
        {/* Content pages only: the home map fills the screen (hidden by CSS there; the agenda links it). */}
        <footer className="site-footer">
          <Link href="/sobre">Sobre, créditos e privacidade</Link>
        </footer>
      </body>
    </html>
  );
}
