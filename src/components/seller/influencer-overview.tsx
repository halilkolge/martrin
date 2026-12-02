import Link from "next/link";

import { Badge, type BadgeVariant } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatTRY } from "@/lib/format-try";
import type { OwnProfile } from "@/server/influencers/owner";

const STATUS: Record<
  OwnProfile["status"],
  { label: string; variant: BadgeVariant }
> = {
  approved: { label: "Yayında", variant: "success" },
  pending: { label: "Onay bekliyor", variant: "warning" },
  rejected: { label: "Reddedildi", variant: "neutral" },
};

/** Influencer'ın Satıcı panelindeki profil ve paket özeti (#18). */
export function InfluencerOverview({
  profile,
}: {
  profile: OwnProfile | null;
}) {
  return (
    <div className="grid gap-6">
      <Card tone="white" className="grid gap-3">
        <h2 className="font-display text-[20px] font-medium">Profilim</h2>
        {profile ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <b className="block">@{profile.handle}</b>
              <span className="text-[13px] text-muted">
                {profile.city} · {profile.niche}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-[14px]">
              <Badge variant={STATUS[profile.status].variant}>
                {STATUS[profile.status].label}
              </Badge>
              {profile.status === "approved" ? (
                <Link
                  href={`/influencer/${profile.handle}`}
                  className="underline"
                >
                  Herkese açık profil
                </Link>
              ) : null}
              <Link href="/panel/satici/profil" className="underline">
                Profili düzenle
              </Link>
            </div>
            {profile.status === "pending" ? (
              <p className="w-full text-[13px] text-muted">
                Profilin yönetici onayından sonra vitrinde görünür.
              </p>
            ) : null}
            {profile.status === "rejected" && profile.rejectionReason ? (
              <p className="w-full text-[13px] text-muted">
                Red gerekçesi: {profile.rejectionReason}. Profili düzenleyip
                kaydedince yeniden onaya gönderilir.
              </p>
            ) : null}
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-muted">Henüz profilin yok.</p>
            <Button href="/panel/satici/profil" size="sm">
              Profil oluştur
            </Button>
          </div>
        )}
      </Card>

      {profile ? (
        <Card tone="white" className="grid gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-[20px] font-medium">Paketlerim</h2>
            <Button
              href="/panel/satici/paketler/yeni"
              variant="outline"
              size="sm"
            >
              + Yeni paket
            </Button>
          </div>
          {profile.packages.length ? (
            <ul className="grid gap-2">
              {profile.packages.map((item) => (
                <li
                  key={item.id}
                  data-package-id={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2 last:border-0 last:pb-0"
                >
                  <span className="min-w-0">
                    {item.title} · {formatTRY(item.priceKurus)}
                  </span>
                  <span className="flex items-center gap-3">
                    <Badge variant={item.active ? "success" : "neutral"}>
                      {item.active ? "Aktif" : "Pasif"}
                    </Badge>
                    <Link
                      href={`/panel/satici/paketler/${item.id}`}
                      className="text-[14px] underline"
                    >
                      Düzenle
                    </Link>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted">Henüz paketin yok.</p>
          )}
        </Card>
      ) : null}
    </div>
  );
}
