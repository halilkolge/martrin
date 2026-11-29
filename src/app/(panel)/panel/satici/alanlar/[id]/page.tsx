import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { SpaceForm } from "@/components/seller/space-form";
import { Card } from "@/components/ui/card";
import { requireRole } from "@/server/auth/session";
import { getOwnedSpaceDetails } from "@/server/spaces/owner";

export const metadata: Metadata = {
  title: "Alanı düzenle | Martrin",
  robots: { index: false },
};

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function EditSpacePage({
  params,
  searchParams,
}: PageProps) {
  const { id } = await params;
  const user = await requireRole(`/panel/satici/alanlar/${id}`);
  const space = await getOwnedSpaceDetails(user.id, id);
  if (!space) notFound();
  // Yeni alan kaydedilince bu sayfaya ?gonderildi=1 ile gelinir.
  const justCreated = (await searchParams).gonderildi === "1";

  return (
    <div className="mx-auto grid w-full max-w-3xl gap-6 px-4 py-8 sm:px-8">
      <nav aria-label="Konum" className="text-[14px] text-muted">
        <Link href="/panel/satici" className="underline">
          Satıcı paneli
        </Link>
      </nav>
      <h1 className="text-balance font-display text-[28px] font-semibold leading-tight tracking-tight md:text-[34px]">
        {space.title}
      </h1>
      {space.status === "active" ? (
        <Card tone="white">
          <p>Yayındaki alanı değiştirmek için bize yaz.</p>
          <Link href="/iletisim" className="mt-2 inline-block underline">
            İletişim
          </Link>
        </Card>
      ) : (
        <SpaceForm
          spaceId={space.id}
          initial={space.form}
          justCreated={justCreated}
        />
      )}
    </div>
  );
}
