import type { Metadata } from "next";
import Link from "next/link";
import { Roboto } from "next/font/google";
import { themeScript } from "@/components/theme/theme-script";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import "./globals.css";
import "@/styles/theme.css";
import { cn } from "@/lib/utils";
import { MusicIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { HeaderHeight } from "@/components/HeaderHeight";
import { Suspense } from "react";
import { Analytics } from "@vercel/analytics/next";
import { StateSelect, StateSelectView } from "@/components/StateSelect";
import { MobileMenu, MobileMenuView } from "@/components/MobileMenu";
import { NavProgress } from "@/components/NavProgress";
import { SiteFooter } from "@/components/SiteFooter";
import { AnalyticsConsent } from "@/components/AnalyticsConsent";
import { SubmitLink, SubmitLinkView } from "@/components/SubmitLink";
import { VenuesLink, VenuesLinkView } from "@/components/VenuesLink";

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
        {/* "light dark": follow the OS; the script below pins a saved choice before first paint. */}
        <meta name="color-scheme" content="light dark" />
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <header className="site-header">
          {/* Phones: two rows (theme.css, .site-header): title and theme on top; state and the page
              buttons below. From sm: everything on one line. */}
          <div className="site-brand flex items-center gap-3">
            <Link href="/" className="site-title text-lg leading-tight sm:text-xl">
              Mapa dos Shows da Cena
            </Link>
            <div className="site-state">
              {/* Both read the path (usePathname), which needs a Suspense boundary to prerender. */}
              <Suspense fallback={<StateSelectView />}>
                <StateSelect />
              </Suspense>
            </div>
          </div>
          <nav aria-label="Principal" className="site-nav flex items-center gap-2">
            {/* Phones: icon buttons (named for screen readers); text from tablet width up. */}
            <Button asChild variant="outline" size="sm" className="size-11 px-0 sm:w-auto sm:px-3">
              <Link href="/bandas" aria-label="Bandas">
                <MusicIcon aria-hidden />
                <span className="sr-only sm:not-sr-only">Bandas</span>
              </Link>
            </Button>
            <Suspense fallback={<VenuesLinkView />}>
              <VenuesLink />
            </Suspense>
            <Suspense fallback={<SubmitLinkView />}>
              <SubmitLink />
            </Suspense>
          </nav>
          <div className="site-theme">
            <ThemeToggle />
          </div>
          {/* Phones only: the actions above, in a menu (the agenda keeps its tab on the map). */}
          <div className="site-menu sm:hidden">
            <Suspense fallback={<MobileMenuView />}>
              <MobileMenu />
            </Suspense>
          </div>
          <HeaderHeight />
        </header>
        {children}
        <Suspense>
          <SiteFooter />
        </Suspense>
        <Suspense>
          <NavProgress />
        </Suspense>
        {/* Vercel Web Analytics: page views, no cookies (see /sobre#privacidade, decision 38). */}
        <Analytics />
        {/* PostHog's cookie choice (decision 52); renders nothing until PostHog has loaded. */}
        <AnalyticsConsent />
      </body>
    </html>
  );
}
