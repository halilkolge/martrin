import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PackagePage } from "@/components/seller/package-page";
import { requireRole } from "@/server/auth/session";
import { getOwnProfile } from "@/server/influencers/owner";

export const metadata: Metadata = {
  title: "Yeni paket | Martrin",
  robots: { index: false },
};

export default async function NewPackagePage() {
  const user = await requireRole("/panel/satici/paketler/yeni");
  if (!(await getOwnProfile(user.id))) notFound();
  return <PackagePage title="Yeni paket" item={null} />;
}
