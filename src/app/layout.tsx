import type { Metadata } from "next";
import Link from "next/link";
import { Atkinson_Hyperlegible, Patrick_Hand } from "next/font/google";
import { themeScript } from "@/components/theme/theme-script";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import "@/styles/theme.css";

const display = Patrick_Hand({
  weight: "400",
  subsets: ["latin", "latin-ext"],
  display: "swap",
  variable: "--font-display",
});
const body = Atkinson_Hyperlegible({
  weight: ["400", "700"],
  subsets: ["latin", "latin-ext"],
  display: "swap",
  variable: "--font-body",
});

export const metadata: Metadata = {
  title: "Mapa dos Shows da Cena",
  description: "Mapa ilustrado das casas independentes da Grande São Paulo e seus próximos shows.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR" className={`${display.variable} ${body.variable}`} suppressHydrationWarning>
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
