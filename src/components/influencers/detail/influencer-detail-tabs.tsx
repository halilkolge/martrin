"use client";

import { useState } from "react";

import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { formatTRY } from "@/lib/format-try";
import type { InfluencerDetail } from "@/server/influencers/get-by-handle";

const tabs = ["Paketler", "Değerlendirmeler", "Sorular"] as const;
type Tab = (typeof tabs)[number];

export function InfluencerDetailTabs({
  packages,
}: {
  packages: InfluencerDetail["packages"];
}) {
  const [activeTab, setActiveTab] = useState<Tab>("Paketler");

  return (
    <section className="grid min-w-0 gap-5">
      <div className="flex flex-wrap gap-2" aria-label="Profil bölümleri">
        {tabs.map((tab) => (
          <Chip
            key={tab}
            pressed={activeTab === tab}
            onPressedChange={() => setActiveTab(tab)}
          >
            {tab}
          </Chip>
        ))}
      </div>
      {activeTab === "Paketler" ? (
        packages.length ? (
          <div className="grid gap-3">
            {packages.map((item) => (
              <Card key={item.id} className="grid gap-2">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h3 className="font-display text-lg font-medium">
                    {item.title}
                  </h3>
                  <span className="font-display text-lg font-semibold tabular-nums">
                    {formatTRY(item.priceKurus)}
                  </span>
                </div>
                <p className="text-[15px] text-muted">{item.description}</p>
                <p className="text-sm text-muted">
                  {item.deliveryDays} günde teslim
                </p>
              </Card>
            ))}
          </div>
        ) : (
          <Card tone="paper">Henüz paket yok</Card>
        )
      ) : activeTab === "Değerlendirmeler" ? (
        <Card tone="paper">Henüz değerlendirme yok</Card>
      ) : (
        <Card tone="paper">Henüz soru yok</Card>
      )}
    </section>
  );
}
