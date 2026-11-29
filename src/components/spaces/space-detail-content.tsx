"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { SpaceDetailSections } from "@/components/spaces/space-detail-sections";
import { UNIT_LABELS } from "@/components/spaces/space-detail-sections";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { formatTRY } from "@/lib/format-try";
import { quoteSpace } from "@/lib/space-price";
import type { SpaceDetail } from "@/server/spaces/get-by-id";
import type { SpaceCard } from "@/server/spaces/search";

const TYPE_LABELS = {
  billboard: "Billboard",
  megalight: "Megalight",
  clp: "Durak / CLP",
  avm_led: "AVM LED Ekran",
  avm_stand: "AVM Stant & Etkinlik",
  dooh: "Dijital Ekran (DOOH)",
  vehicle: "Araç Giydirme",
  other: "Diğer",
} as const;

const PRINT_LABELS = {
  included: "Baskı dahil",
  extra: "Baskı ayrı ücretli",
  advertiser: "Reklam veren getirir",
} as const;

export function SpaceDetailContent({ space }: { space: SpaceDetail }) {
  const [unit, setUnit] = useState<string>(space.prices[0]?.unit ?? "day");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const selectedPrice = space.prices.find((price) => price.unit === unit);
  const quote = useMemo(
    () =>
      startDate && endDate
        ? quoteSpace(space.prices, unit, startDate, endDate)
        : null,
    [endDate, space.prices, startDate, unit],
  );
  const mapSpace: SpaceCard = {
    id: space.id,
    title: space.title,
    type: space.type,
    city: space.city,
    district: space.district,
    lat: space.lat,
    lng: space.lng,
    photoUrl: space.photoUrl,
    digital: space.digital,
    lit: space.lit,
    minPriceKurus: selectedPrice?.priceKurus ?? null,
    minPriceUnit: selectedPrice?.unit ?? null,
  };

  const printLabel = space.digital
    ? "Dijital, baskı yok"
    : PRINT_LABELS[space.printOption];

  return (
    <main className="grid min-w-0 gap-7 px-4 py-7 sm:px-8 lg:px-12">
      <nav aria-label="Sayfa yolu" className="text-sm text-muted">
        <Link href="/alanlar" className="underline underline-offset-4">
          Reklam alanları
        </Link>{" "}
        / {space.city} / {TYPE_LABELS[space.type]}
      </nav>

      <div className="grid min-w-0 gap-7 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        <SpaceDetailSections
          space={space}
          typeLabel={TYPE_LABELS[space.type]}
          printLabel={printLabel}
          mapSpace={mapSpace}
        />

        <aside className="grid h-fit min-w-0 gap-4 lg:sticky lg:top-24">
          <Card
            tone="white"
            className="grid gap-4 ring-2 ring-ink"
            style={{ padding: "1.25rem" }}
          >
            <Select
              label="Fiyat birimi"
              value={unit}
              onChange={(event) => setUnit(event.target.value)}
            >
              {space.prices.map((price) => (
                <option key={price.unit} value={price.unit}>
                  {UNIT_LABELS[price.unit]}
                </option>
              ))}
            </Select>
            {selectedPrice ? (
              <p className="font-display text-[30px] font-semibold tabular-nums">
                {formatTRY(selectedPrice.priceKurus)}
                <span className="text-base font-normal text-muted">
                  {" "}
                  / {UNIT_LABELS[selectedPrice.unit]}
                </span>
              </p>
            ) : null}
            <label className="grid gap-1.5 font-display text-sm font-medium">
              Başlangıç tarihi
              <input
                type="date"
                value={startDate}
                onChange={(event) => setStartDate(event.target.value)}
                className="h-11 min-w-0 rounded-xl border border-line bg-white px-3 text-base focus-visible:outline-2 focus-visible:outline-violet"
              />
            </label>
            <label className="grid gap-1.5 font-display text-sm font-medium">
              Bitiş tarihi
              <input
                type="date"
                value={endDate}
                onChange={(event) => setEndDate(event.target.value)}
                className="h-11 min-w-0 rounded-xl border border-line bg-white px-3 text-base focus-visible:outline-2 focus-visible:outline-violet"
              />
            </label>
            {quote && "error" in quote ? (
              <p role="alert" className="text-sm text-bad">
                {quote.error}
              </p>
            ) : quote ? (
              <p
                aria-live="polite"
                className="font-display text-xl font-semibold tabular-nums"
              >
                Toplam: {formatTRY(quote.totalKurus)}
              </p>
            ) : null}
            <Button
              href={`/giris?next=%2Falan%2F${space.id}`}
              className="w-full"
            >
              Sepete ekle
            </Button>
          </Card>
        </aside>
      </div>
    </main>
  );
}
