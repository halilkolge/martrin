import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { SpaceForm } from "@/components/seller/space-form";
import { requireRole } from "@/server/auth/session";

export const metadata: Metadata = {
  title: "Yeni alan | Martrin",
  robots: { index: false },
};

export default async function NewSpacePage() {
  const user = await requireRole("/panel/satici/alanlar/yeni");
  if (user.role !== "space_owner") notFound();
  return (
    <div className="mx-auto grid w-full max-w-3xl gap-6 px-4 py-8 sm:px-8">
      <nav aria-label="Konum" className="text-[14px] text-muted">
        <Link href="/panel/satici" className="underline">
          Satıcı paneli
        </Link>
      </nav>
      <h1 className="font-display text-[28px] font-semibold leading-tight tracking-tight md:text-[34px]">
        Yeni alan
      </h1>
      <p className="text-muted">
        Alanın onaylandıktan sonra yayına girer. Fiyatları kaydettikten sonra
        İlanlarım listesinden ekleyebilirsin.
      </p>
      <SpaceForm spaceId={null} initial={null} />
    </div>
  );
}
