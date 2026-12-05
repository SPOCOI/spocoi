import { Poppins } from "next/font/google";
import { headers } from "next/headers";
import Script from "next/script";
import { Analytics } from "@vercel/analytics/next";
import { SiteVisitTracker } from "@/components/SiteVisitTracker";
import { LOCALE_HEADER, defaultLocale, isLocale } from "@/i18n/config";
import "./globals.css";

const poppins = Poppins({
  subsets: ["latin", "latin-ext"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-poppins",
  display: "swap",
});

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const requested = (await headers()).get(LOCALE_HEADER) ?? "";
  const lang = isLocale(requested) ? requested : defaultLocale;

  return (
    <html lang={lang} className={poppins.variable} suppressHydrationWarning>
      <head>
        {/* Blocking, runs before first paint — applies the stored theme
            before React hydrates, so there's no flash of the wrong theme
            on a fresh page load. Keep in sync with ThemeToggle.tsx. External
            file (not inline) so the CSP script-src doesn't need
            'unsafe-inline'. */}
        <Script src="/theme-init.js" strategy="beforeInteractive" />
      </head>
      <body className="min-h-screen font-sans antialiased">
        {children}
        <Analytics />
        <SiteVisitTracker />
      </body>
    </html>
  );
}
