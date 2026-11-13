import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { connection } from "next/server";

import { brand } from "@/lib/brand";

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
  appleWebApp: { capable: true, title: brand.shortName, statusBarStyle: "default" },
  formatDetection: { telephone: false },
  // Private app for friends: keep it out of search engines.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: brand.lightBackground },
    { media: "(prefers-color-scheme: dark)", color: brand.darkBackground },
  ],
  colorScheme: "light dark",
  width: "device-width",
  initialScale: 1,
  // Draw under the iPhone notch / home indicator; we pad with safe-area insets.
  viewportFit: "cover",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Opt every route into request-time rendering so each response gets a fresh
  // CSP nonce (see src/proxy.ts and docs/adr/0001-nonce-based-csp.md).
  await connection();

  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
