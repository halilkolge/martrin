import type { Metadata } from "next";

import { PanelPlaceholder } from "@/components/panel/panel-placeholder";
import { InfluencerOverview } from "@/components/seller/influencer-overview";
import { OwnedSpaces } from "@/components/seller/owned-spaces";
import { getSettings } from "@/server/admin/settings";
import { requireRole } from "@/server/auth/session";
import { getOwnProfile } from "@/server/influencers/owner";
import { getOwnedSpaces } from "@/server/spaces/owner";

export const metadata: Metadata = {
  title: "Satıcı paneli | Martrin",
  robots: { index: false },
};

export default async function PanelSaticiPage() {
  const user = await requireRole("/panel/satici");
  if (user.role !== "space_owner" && user.role !== "influencer")
    return <PanelPlaceholder title="Satıcı paneli" />;
  return (
    <div className="mx-auto grid w-full max-w-[1440px] gap-6 px-4 py-8 sm:px-8 lg:px-12">
      <h1 className="font-display text-[32px] font-semibold leading-none tracking-tight md:text-[40px]">
        Satıcı paneli
      </h1>
      {user.role === "space_owner" ? (
        <OwnedSpaces spaces={await getOwnedSpaces(user.id)} />
      ) : (
        <InfluencerOverview
          profile={await getOwnProfile(user.id)}
          minFollowers={(await getSettings()).minFollowers}
        />
      )}
    </div>
  );
}
