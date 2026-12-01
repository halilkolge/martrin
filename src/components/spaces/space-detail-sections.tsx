import Image from "next/image";

import { SpaceMapLoader } from "@/components/spaces/space-map-loader";
import { Card } from "@/components/ui/card";
import { formatTRY } from "@/lib/format-try";
import type { SpaceDetail } from "@/server/spaces/get-by-id";
import type { SpaceCard } from "@/server/spaces/search";

export const UNIT_LABELS = {
  day: "gün",
  week: "hafta",
  two_weeks: "15 gün",
  month: "ay",
  spot: "spot",
  event: "etkinlik",
} as const;

function formatViews(value: number): string {
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toLocaleString("tr-TR", { maximumFractionDigits: 1 })} Mn`;
  }
  if (value >= 1_000) {
    return `${Math.round(value / 1_000).toLocaleString("tr-TR")} B`;
  }
  return String(value);
}

export function SpaceDetailSections({
  space,
  typeLabel,
  printLabel,
  mapSpace,
}: {
  space: SpaceDetail;
  typeLabel: string;
  printLabel: string;
  mapSpace: SpaceCard;
}) {
  const spot =
    space.digital && space.spotSeconds && space.spotsPerHour
      ? `${space.spotSeconds} sn · saatte ${space.spotsPerHour} gösterim`
      : null;

  return (
    <div className="grid min-w-0 gap-6">
      <div className="relative aspect-[16/8] overflow-hidden rounded-2xl bg-paper">
        {space.photoUrl ? (
          <Image
            src={space.photoUrl}
            alt={space.title}
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 65vw"
            className="object-cover"
          />
        ) : null}
      </div>

      <header className="grid gap-2">
        <span className="text-sm text-muted">{typeLabel}</span>
        <h1 className="font-display text-[30px] font-semibold leading-tight tracking-tight md:text-[38px]">
          {space.title}
        </h1>
        <p className="text-muted">
          {space.city} · {space.district}
        </p>
      </header>

      <dl
        className={`grid min-w-0 grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line ${spot ? "md:grid-cols-5" : "md:grid-cols-4"}`}
      >
        <div className="min-w-0 bg-white p-4">
          <dt className="text-xs font-bold uppercase tracking-wider text-muted">
            Ölçü
          </dt>
          <dd className="mt-1 font-semibold">
            {(space.widthCm / 100).toLocaleString("tr-TR")} ×{" "}
            {(space.heightCm / 100).toLocaleString("tr-TR")} m
          </dd>
        </div>
        <div className="min-w-0 bg-white p-4">
          <dt className="text-xs font-bold uppercase tracking-wider text-muted">
            Günlük gösterim
          </dt>
          <dd className="mt-1 font-semibold">
            ≈ {formatViews(space.estDailyViews)}
          </dd>
        </div>
        <div className="min-w-0 bg-white p-4">
          <dt className="text-xs font-bold uppercase tracking-wider text-muted">
            Aydınlatma
          </dt>
          <dd className="mt-1 font-semibold">
            {space.lit ? "Işıklı" : "Işıksız"}
          </dd>
        </div>
        <div className="min-w-0 bg-white p-4">
          <dt className="text-xs font-bold uppercase tracking-wider text-muted">
            Baskı
          </dt>
          <dd className="mt-1 font-semibold">{printLabel}</dd>
        </div>
        {spot ? (
          <div className="col-span-2 min-w-0 bg-white p-4 md:col-span-1">
            <dt className="text-xs font-bold uppercase tracking-wider text-muted">
              Spot
            </dt>
            <dd className="mt-1 font-semibold">{spot}</dd>
          </div>
        ) : null}
      </dl>

      <Card
        tone="white"
        className="grid min-w-0 gap-4"
        style={{ padding: "1.25rem" }}
      >
        <h2 className="font-display text-xl font-medium">
          Doluluk takvimi yakında
        </h2>
      </Card>

      <section className="grid min-w-0 gap-3">
        <h2 className="font-display text-xl font-medium">Fiyat birimleri</h2>
        <div className="overflow-x-auto rounded-2xl border border-line bg-white">
          <table className="w-full min-w-[280px] text-left text-sm">
            <thead>
              <tr className="border-b border-line text-muted">
                <th scope="col" className="px-4 py-3 font-medium">
                  Birim
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  Fiyat
                </th>
              </tr>
            </thead>
            <tbody>
              {space.prices.map((price) => (
                <tr
                  key={price.unit}
                  className="border-b border-line last:border-0"
                >
                  <th scope="row" className="px-4 py-3 font-medium">
                    {UNIT_LABELS[price.unit]}
                  </th>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formatTRY(price.priceKurus)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-label="Harita" className="grid min-w-0 gap-3">
        <SpaceMapLoader
          spaces={[mapSpace]}
          selectedId={space.id}
          onSelect={() => undefined}
        />
      </section>
    </div>
  );
}
