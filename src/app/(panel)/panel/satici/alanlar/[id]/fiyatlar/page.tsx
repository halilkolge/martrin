import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { SpacePriceForm } from "@/components/seller/space-price-form";
import { requireRole } from "@/server/auth/session";
import { getOwnedSpace } from "@/server/spaces/owner";

export const metadata: Metadata = {
  title: "Fiyatlar | Martrin",
  robots: { index: false },
};

type PageProps = { params: Promise<{ id: string }> };

export default async function SpacePricesPage({ params }: PageProps) {
  const { id } = await params;
  const user = await requireRole(`/panel/satici/alanlar/${id}/fiyatlar`);
  const space = await getOwnedSpace(user.id, id);
  if (!space) notFound();

  return (
    <div className="mx-auto grid w-full max-w-3xl gap-6 px-4 py-8 sm:px-8">
      <nav aria-label="Konum" className="text-[14px] text-muted">
        <Link href="/panel/satici" className="underline">
          Satıcı paneli
        </Link>
      </nav>
      <h1 className="text-balance font-display text-[28px] font-semibold leading-tight tracking-tight md:text-[34px]">
        {space.title} · Fiyatlar
      </h1>
      <SpacePriceForm space={space} />
    </div>
  );
}
