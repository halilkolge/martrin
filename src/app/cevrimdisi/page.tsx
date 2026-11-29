import type { Metadata } from "next";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Çevrimdışı | Martrin",
  robots: { index: false },
};

export default function OfflinePage() {
  return (
    <div className="grid place-items-center px-4 py-16 sm:px-8">
      <Card
        tone="white"
        className="grid max-w-lg justify-items-center gap-4 text-center"
      >
        <h1 className="font-display text-[28px] font-semibold leading-tight tracking-tight">
          İnternet bağlantın yok
        </h1>
        <p className="text-muted">
          Bağlantın geri gelince sayfayı yenile. Gezdiğin alanlar ve
          influencer&apos;lar seni bekliyor.
        </p>
        <Button href="/">Ana sayfaya dön</Button>
      </Card>
    </div>
  );
}
