import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PackagePage } from "@/components/seller/package-page";
import { requireRole } from "@/server/auth/session";
import { getOwnPackage } from "@/server/influencers/owner";

export const metadata: Metadata = {
  title: "Paketi düzenle | Martrin",
  robots: { index: false },
};

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function EditPackagePage({
  params,
  searchParams,
}: PageProps) {
  const { id } = await params;
  const user = await requireRole(`/panel/satici/paketler/${id}`);
  const item = await getOwnPackage(user.id, id);
  if (!item) notFound();
  // Yeni paket kaydedilince bu sayfaya ?kaydedildi=1 ile gelinir.
  const justCreated = (await searchParams).kaydedildi === "1";
  return (
    <PackagePage
      title={`${item.title} · Paket`}
      item={item}
      justCreated={justCreated}
    />
  );
}
