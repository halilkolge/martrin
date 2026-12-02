import type { Metadata } from "next";

import { BriefCard } from "@/components/briefs/brief-card";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { todayInIstanbul } from "@/lib/availability";
import { listOpenBriefs } from "@/server/briefs/briefs";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "İlanlar & ihaleler | Martrin",
  alternates: { canonical: "/ilanlar" },
};

export default async function BriefsPage() {
  const briefs = await listOpenBriefs(todayInIstanbul());
  return (
    <div className="mx-auto grid w-full max-w-[1440px] gap-6 px-4 py-8 sm:px-8 lg:px-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[32px] font-semibold leading-none tracking-tight md:text-[40px]">
            İlanlar & ihaleler
          </h1>
          <p className="mt-2 max-w-[60ch] text-muted">
            Markalar ihtiyacını yazar. Influencer&apos;lar ve alan sahipleri
            fiyatıyla başvurur, marka en uygun başvuruyu seçer.
          </p>
        </div>
        <Button href="/ilanlar/yeni">+ İlan aç</Button>
      </div>
      {briefs.length ? (
        <div className="grid gap-3">
          {briefs.map((brief) => (
            <BriefCard key={brief.id} brief={brief} />
          ))}
        </div>
      ) : (
        <Card tone="white" className="text-center text-muted">
          Şu an açık ilan yok. İlk ilanı sen aç.
        </Card>
      )}
    </div>
  );
}
