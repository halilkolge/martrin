import type { Metadata } from "next";

import { SettingsLog } from "@/components/admin/settings-log";
import { SettingsPanel } from "@/components/admin/settings-panel";
import { SpaceQueue } from "@/components/admin/space-queue";
import { requireRole } from "@/server/auth/session";
import { listPendingInfluencers } from "@/server/admin/influencer-queue";
import { getSettings, listSettingChanges } from "@/server/admin/settings";
import { listPendingSpaces } from "@/server/admin/space-queue";

export const metadata: Metadata = {
  title: "Platform ayarları | Martrin",
  robots: { index: false },
};

export default async function YonetimPage() {
  await requireRole("/yonetim");
  const [spaces, influencers, settings, changes] = await Promise.all([
    listPendingSpaces(),
    listPendingInfluencers(),
    getSettings(),
    listSettingChanges(),
  ]);
  return (
    <div className="mx-auto grid w-full max-w-[1440px] gap-6 px-4 py-8 sm:px-8 lg:px-12">
      <div>
        <div className="text-[14px] text-muted">Yönetim</div>
        <h1 className="mt-1 font-display text-[32px] font-semibold leading-none tracking-tight md:text-[40px]">
          Platform ayarları
        </h1>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="grid content-start gap-6">
          <SettingsPanel settings={settings} />
          <SettingsLog changes={changes} />
        </div>
        <SpaceQueue spaces={spaces} influencers={influencers} />
      </div>
    </div>
  );
}
