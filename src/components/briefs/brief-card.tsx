import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { formatDay } from "@/lib/availability";
import { CHANNEL_LABEL } from "@/lib/brief-form";
import { formatTRY } from "@/lib/format-try";
import type { BriefSummary } from "@/server/briefs/briefs";

/** İlan özeti (prototip: Briefs.tsx satırı). */
export function BriefCard({ brief }: { brief: BriefSummary }) {
  return (
    <Link
      href={`/ilanlar/${brief.id}`}
      className="grid gap-3 rounded-card bg-white p-5 transition hover:ring-2 hover:ring-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet md:grid-cols-[1fr_auto] md:items-center"
    >
      <div className="grid min-w-0 gap-1.5">
        <div className="flex flex-wrap gap-2">
          <Badge variant="info">İlan</Badge>
          {brief.channels.map((channel) => (
            <Badge key={channel}>{CHANNEL_LABEL[channel]}</Badge>
          ))}
        </div>
        <h2 className="font-display text-[18px] font-medium">{brief.title}</h2>
        <p className="text-[14px] text-muted">
          {brief.brand} · {brief.city} · Son gün {formatDay(brief.deadline)}
        </p>
      </div>
      <div className="grid gap-1 md:justify-items-end">
        <span className="font-display text-[18px] font-semibold tabular-nums">
          {formatTRY(brief.budgetMinKurus)} – {formatTRY(brief.budgetMaxKurus)}
        </span>
        <span className="text-[13px] text-muted">
          {brief.applications} başvuru
        </span>
      </div>
    </Link>
  );
}
