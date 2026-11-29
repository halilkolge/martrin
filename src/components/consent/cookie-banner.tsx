"use client";

import Link from "next/link";

import { Button } from "@/components/ui/button";

import { saveConsent, useCookieConsent } from "./use-cookie-consent";

/** İlk ziyarette çıkan çerez bandı (#68); onay verilince kaybolur. */
export function CookieBanner() {
  const { ready, consent } = useCookieConsent();
  if (!ready || consent) return null;

  return (
    <section
      aria-label="Çerez bildirimi"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-ink text-white"
      style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
    >
      <div className="mx-auto flex max-w-[1480px] flex-wrap items-center gap-x-6 gap-y-3 px-4 py-4 sm:px-8 lg:px-12">
        <p className="min-w-0 flex-1 basis-72 text-[14px] text-white/85">
          Siteyi çalıştırmak için zorunlu çerezler kullanıyoruz. Analitik ve
          pazarlama çerezleri yalnızca onay verirsen çalışır.{" "}
          <Link
            href="/cerez-tercihleri"
            className="whitespace-nowrap underline"
          >
            Tercihleri yönet
          </Link>
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            onClick={() => saveConsent({ analitik: true, pazarlama: true })}
          >
            Tümünü kabul et
          </Button>
          {/* Koyu zeminde açık kenarlıklı düğme; Button varyantları açık zemin için. */}
          <button
            type="button"
            className="inline-flex h-9 items-center rounded-2xl border border-white/70 px-4 font-display text-sm font-medium text-white transition hover:bg-white hover:text-ink"
            onClick={() => saveConsent({ analitik: false, pazarlama: false })}
          >
            Yalnızca zorunlu
          </button>
        </div>
      </div>
    </section>
  );
}
