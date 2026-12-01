import Link from "next/link";

import { TYPE_LABELS } from "@/components/spaces/space-card";
import { UNIT_LABELS } from "@/components/spaces/space-detail-sections";
import { Badge, type BadgeVariant } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { OwnedSpaceSummary } from "@/server/spaces/owner";

const STATUS: Record<
  OwnedSpaceSummary["status"],
  { label: string; variant: BadgeVariant }
> = {
  active: { label: "Yayında", variant: "success" },
  pending: { label: "Onay bekliyor", variant: "warning" },
  rejected: { label: "Reddedildi", variant: "neutral" },
  draft: { label: "Taslak", variant: "neutral" },
};

/** Alan sahibinin kendi alanları (prototip: SellerPanel "İlanlarım"). */
export function OwnedSpaces({ spaces }: { spaces: OwnedSpaceSummary[] }) {
  return (
    <Card tone="white" className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-[20px] font-medium">İlanlarım</h2>
        <Button href="/panel/satici/alanlar/yeni" variant="outline" size="sm">
          + Yeni alan
        </Button>
      </div>
      {spaces.length ? (
        <ul className="grid gap-3">
          {spaces.map((space) => (
            <li
              key={space.id}
              data-owned-space-id={space.id}
              className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 border-b border-line pb-3 last:border-0 last:pb-0"
            >
              <div className="min-w-0">
                <b className="block truncate">{space.title}</b>
                <span className="text-[13px] text-muted">
                  {TYPE_LABELS[space.type]}
                  {space.units.length
                    ? ` · ${space.units.map((unit) => UNIT_LABELS[unit]).join(", ")}`
                    : ""}
                </span>
              </div>
              <Badge variant={STATUS[space.status].variant}>
                {STATUS[space.status].label}
              </Badge>
              {space.status === "rejected" && space.rejectionReason ? (
                <p className="col-span-2 text-[13px] text-muted">
                  Red gerekçesi: {space.rejectionReason}
                </p>
              ) : null}
              <span className="col-span-2 flex flex-wrap gap-4 text-[14px]">
                <Link
                  href={`/panel/satici/alanlar/${space.id}/fiyatlar`}
                  className="underline"
                >
                  Fiyatları düzenle
                </Link>
                <Link
                  href={`/panel/satici/alanlar/${space.id}`}
                  className="underline"
                >
                  Düzenle
                </Link>
                <Link
                  href={`/panel/satici/alanlar/${space.id}/takvim`}
                  className="underline"
                >
                  Takvim
                </Link>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted">Henüz alanın yok.</p>
      )}
    </Card>
  );
}
