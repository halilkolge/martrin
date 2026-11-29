import type { Metadata } from "next";

import { SpaceQueue } from "@/components/admin/space-queue";
import { requireRole } from "@/server/auth/session";
import { listPendingSpaces } from "@/server/admin/space-queue";

export const metadata: Metadata = {
  title: "Platform ayarları | Martrin",
  robots: { index: false },
};

export default async function YonetimPage() {
  await requireRole("/yonetim");
  const spaces = await listPendingSpaces();
  return (
    <div className="mx-auto grid w-full max-w-[1440px] gap-6 px-4 py-8 sm:px-8 lg:px-12">
      <div>
        <div className="text-[14px] text-muted">Yönetim</div>
        <h1 className="mt-1 font-display text-[32px] font-semibold leading-none tracking-tight md:text-[40px]">
          Platform ayarları
        </h1>
      </div>
      <SpaceQueue spaces={spaces} />
    </div>
  );
}
