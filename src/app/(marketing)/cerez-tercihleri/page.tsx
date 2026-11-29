import type { Metadata } from "next";

import { CookiePreferences } from "@/components/consent/cookie-preferences";
import { Card } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Çerez tercihleri | Martrin",
};

export default function CookiePreferencesPage() {
  return (
    <div className="mx-auto grid w-full max-w-3xl gap-6 px-4 py-10 sm:px-8">
      <Card tone="white" className="grid gap-4">
        <div>
          <h1 className="font-display text-[26px] font-semibold tracking-tight">
            Çerez tercihleri
          </h1>
          <p className="mt-1 text-[15px] text-muted">
            Zorunlu çerezler dışındakiler yalnızca onay verirsen çalışır.
          </p>
        </div>
        <CookiePreferences />
      </Card>
    </div>
  );
}
