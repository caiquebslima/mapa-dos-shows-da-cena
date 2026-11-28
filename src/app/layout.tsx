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
          {/* Inline, so on phones the select follows the last word of the title instead of a new line. */}
          <div>
            <Link href="/" className="site-title">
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
      </body>
    </html>
  );
}
