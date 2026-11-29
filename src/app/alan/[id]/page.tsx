import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";

import { TYPE_LABELS, UNIT_LABELS } from "@/components/spaces/space-card";
import { SpaceMapLoader } from "@/components/spaces/space-map-loader";
import { SpaceQuote } from "@/components/spaces/space-quote";
import { Card } from "@/components/ui/card";
import { Table } from "@/components/ui/table";
import { formatTRY } from "@/lib/format-try";
import { getSpaceById, type SpaceDetail } from "@/server/spaces/get-by-id";

export const dynamic = "force-dynamic";

// generateMetadata ve sayfa aynı istekte tek sorgu paylaşsın.
const getSpace = cache(getSpaceById);

type PageProps = { params: Promise<{ id: string }> };

const PRINT_LABELS: Record<SpaceDetail["printOption"], string> = {
  included: "Baskı fiyata dahil",
  extra: "Baskı ayrıca ücretlendirilir",
  advertiser: "Baskıyı reklam veren sağlar",
};

const meters = (cm: number) =>
  (cm / 100).toLocaleString("tr-TR", { maximumFractionDigits: 2 });

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const space = await getSpace((await params).id);
  if (!space) return { title: "Alan bulunamadı | Martrin" };
  return {
    title: `${space.title} | Martrin`,
    description: `${space.city} ${space.district} bölgesinde ${TYPE_LABELS[space.type]} reklam alanı. Fiyatları gör, tarih seç, kampanyana ekle.`,
  };
}

export default async function SpaceDetailPage({ params }: PageProps) {
  const space = await getSpace((await params).id);
  if (!space) notFound();

  const facts = [
    ["Ölçü", `${meters(space.widthCm)} × ${meters(space.heightCm)} m`],
    ["Günlük gösterim", `≈ ${space.estDailyViews.toLocaleString("tr-TR")}`],
    ["Aydınlatma", space.lit ? "Işıklı" : "Işıksız"],
    ["Ekran", space.digital ? "Dijital" : "Statik"],
    ["Baskı", PRINT_LABELS[space.printOption]],
  ];

  return (
    <div className="mx-auto grid max-w-[1440px] gap-8 px-4 py-8 sm:px-8 lg:px-12">
      <nav aria-label="Konum" className="text-[14px] text-muted">
        <Link href="/alanlar" className="underline">
          Reklam alanları
        </Link>{" "}
        / {space.city} / {TYPE_LABELS[space.type]}
      </nav>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="grid min-w-0 content-start gap-6">
          <div className="relative aspect-[16/9] overflow-hidden rounded-2xl bg-white">
            {space.photoUrl ? (
              <Image
                src={space.photoUrl}
                alt={space.title}
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 60vw"
                className="object-cover"
              />
            ) : null}
          </div>
          <div className="grid gap-3">
            <span className="w-fit rounded-full bg-ink px-3 py-1 text-[12.5px] font-medium text-lime">
              {TYPE_LABELS[space.type]}
            </span>
            <h1 className="text-balance font-display text-[30px] font-semibold leading-tight tracking-tight md:text-[38px]">
              {space.title}
            </h1>
            <p className="text-muted">
              {space.city} · {space.district}
            </p>
          </div>
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line md:grid-cols-5">
            {facts.map(([label, value]) => (
              <div key={label} className="bg-white p-4">
                <dt className="text-[12px] font-bold uppercase tracking-wider text-muted">
                  {label}
                </dt>
                <dd className="mt-1 font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
          <Table
            caption="Fiyat birimleri"
            columns={[
              { key: "unit", header: "Birim" },
              { key: "price", header: "Fiyat", align: "right" },
            ]}
            rows={space.prices.map((price) => ({
              key: price.unit,
              cells: {
                unit: UNIT_LABELS[price.unit],
                price: formatTRY(price.priceKurus),
              },
            }))}
            emptyLabel="Bu alan için henüz fiyat girilmedi."
          />
          <Card className="grid gap-2">
            <h2 className="font-display text-[20px] font-medium">Müsaitlik</h2>
            <p className="text-muted">Doluluk takvimi yakında.</p>
          </Card>
          <section className="grid gap-3" aria-labelledby="space-location">
            <h2
              id="space-location"
              className="font-display text-[20px] font-medium"
            >
              Konum
            </h2>
            <SpaceMapLoader
              spaces={[
                {
                  id: space.id,
                  title: space.title,
                  lat: space.lat,
                  lng: space.lng,
                },
              ]}
              center={[space.lat, space.lng]}
              zoom={14}
              className="h-[280px]"
            />
          </section>
        </div>
        <aside className="h-fit lg:sticky lg:top-24">
          <Card className="ring-2 ring-ink">
            <SpaceQuote spaceId={space.id} prices={space.prices} />
          </Card>
        </aside>
      </div>
    </div>
  );
}
