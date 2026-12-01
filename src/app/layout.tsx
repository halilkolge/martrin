import type { Metadata, Viewport } from "next";
import { DM_Sans, Poppins } from "next/font/google";
import type { ReactNode } from "react";

import { CookieBanner } from "@/components/consent/cookie-banner";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { ServiceWorkerRegister } from "@/components/pwa/service-worker-register";

import { siteUrl } from "@/lib/site-url";

import "./globals.css";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["500", "600"],
  variable: "--font-poppins",
  display: "swap",
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-dm-sans",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: "Martrin",
  description: "Influencer'dan billboarda, 81 ilde tek sepet.",
  appleWebApp: { capable: true, title: "Martrin", statusBarStyle: "black" },
  openGraph: { siteName: "Martrin", locale: "tr_TR", type: "website" },
};

export const viewport: Viewport = { themeColor: "#151515" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="tr" className={`${poppins.variable} ${dmSans.variable}`}>
      <body className="flex min-h-screen flex-col bg-paper font-sans text-ink antialiased">
        <SiteHeader />
        <main className="flex-1">{children}</main>
        <SiteFooter />
        <ServiceWorkerRegister />
        <CookieBanner />
      </body>
    </html>
  );
}
