import Link from "next/link";

import { TYPE_LABELS } from "@/components/spaces/space-card";
import { UNIT_LABELS } from "@/components/spaces/space-detail-sections";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import type { OwnedSpaceSummary } from "@/server/spaces/owner";

/** Alan sahibinin kendi alanları (prototip: SellerPanel "İlanlarım"). */
export function OwnedSpaces({ spaces }: { spaces: OwnedSpaceSummary[] }) {
  return (
    <Card tone="white" className="grid gap-3">
      <h2 className="font-display text-[20px] font-medium">İlanlarım</h2>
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
              <Badge
                variant={space.status === "active" ? "success" : "neutral"}
              >
                {space.status === "active" ? "Yayında" : "Taslak"}
              </Badge>
              <Link
                href={`/panel/satici/alanlar/${space.id}/fiyatlar`}
                className="col-span-2 w-fit text-[14px] underline"
              >
                Fiyatları düzenle
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted">Henüz alanın yok.</p>
      )}
    </Card>
  );
}
