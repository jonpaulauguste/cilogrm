import { SpeedInsights } from "@vercel/speed-insights/next";
import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { cookies } from "next/headers";
import { connection } from "next/server";

import { brand } from "@/lib/brand";
import { startupImages } from "@/lib/splash-screens";
import { THEME_COOKIE, parseTheme, themeClass, type Theme } from "@/lib/theme";

import "./globals.css";

// next/font downloads fonts at build time and self-hosts them, so the CSP can
// stay `font-src 'self'` with no third-party font requests.
const geistSans = Geist({ variable: "--font-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: brand.name, template: `%s · ${brand.name}` },
  description: brand.description,
  applicationName: brand.name,
  // "default" lets iOS pick status-bar text that contrasts with theme-color in
  // both light and dark mode ("black-translucent" would vanish on white).
  appleWebApp: {
    capable: true,
    title: brand.shortName,
    statusBarStyle: "default",
    // Branded launch screen instead of a white flash when opening the app.
    startupImage: startupImages(),
  },
  formatDetection: { telephone: false },
  // Private app for friends: keep it out of search engines.
  robots: { index: false, follow: false },
};

async function currentTheme(): Promise<Theme> {
  return parseTheme((await cookies()).get(THEME_COOKIE)?.value);
}

/** Browser chrome (status bar, address bar) matches the chosen theme. */
export async function generateViewport(): Promise<Viewport> {
  const theme = await currentTheme();
  const themeColor =
    theme === "system"
      ? [
          { media: "(prefers-color-scheme: light)", color: brand.lightBackground },
          { media: "(prefers-color-scheme: dark)", color: brand.darkBackground },
        ]
      : theme === "dark"
        ? brand.darkBackground
        : brand.lightBackground;

  return {
    themeColor,
    colorScheme: theme === "system" ? "light dark" : theme,
    width: "device-width",
    initialScale: 1,
    // Draw under the iPhone notch / home indicator; we pad with safe-area insets.
    viewportFit: "cover",
  };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Opt every route into request-time rendering so each response gets a fresh
  // CSP nonce (see src/proxy.ts and docs/adr/0001-nonce-based-csp.md).
  await connection();
  const theme = await currentTheme();

  return (
    <html
      lang="en"
      className={`${themeClass(theme)} ${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        {children}
        {/* Real-user Core Web Vitals, cookieless (docs/adr/0010). Only on
            Vercel, where its same-origin endpoint exists. */}
        {process.env.VERCEL && <SpeedInsights />}
      </body>
    </html>
  );
}
