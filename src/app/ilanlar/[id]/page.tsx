import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ApplicationForm } from "@/components/briefs/application-form";
import { ApplicationList } from "@/components/briefs/application-list";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatDay, todayInIstanbul } from "@/lib/availability";
import { APPLICATION_STATUS, CHANNEL_LABEL } from "@/lib/brief-form";
import { formatTRY } from "@/lib/format-try";
import { getCurrentUser } from "@/server/auth/session";
import { getBriefView, type BriefView } from "@/server/briefs/briefs";

export const metadata: Metadata = { title: "İlan | Martrin" };

type PageProps = { params: Promise<{ id: string }> };

export default async function BriefPage({ params }: PageProps) {
  const { id } = await params;
  const user = await getCurrentUser();
  const view = await getBriefView(id, user, todayInIstanbul());
  if (!view) notFound();
  const { brief } = view;

  return (
    <div className="mx-auto grid w-full max-w-[1440px] gap-6 px-4 py-8 sm:px-8 lg:px-12">
      <nav aria-label="Konum" className="text-[14px] text-muted">
        <Link href="/ilanlar" className="underline">
          İlanlar & ihaleler
        </Link>
      </nav>
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <Card tone="white" className="grid content-start gap-4">
          <div className="flex flex-wrap gap-2">
            {brief.channels.map((channel) => (
              <Badge key={channel}>{CHANNEL_LABEL[channel]}</Badge>
            ))}
          </div>
          <h1 className="font-display text-[28px] font-semibold leading-tight tracking-tight md:text-[34px]">
            {brief.title}
          </h1>
          <p className="text-[14px] text-muted">
            {brief.brand} · {brief.city} · Son gün {formatDay(brief.deadline)}
            {view.open ? "" : " (başvurular kapandı)"}
          </p>
          <p className="font-display text-[20px] font-semibold tabular-nums">
            {formatTRY(brief.budgetMinKurus)} –{" "}
            {formatTRY(brief.budgetMaxKurus)}
          </p>
          <p className="whitespace-pre-line">{brief.description}</p>
        </Card>
        <Card tone="white" className="grid content-start gap-3">
          <SidePanel view={view} signedIn={Boolean(user)} />
        </Card>
      </div>
    </div>
  );
}

/** Sağ sütun: sahibe başvurular, başvurana durumu, satıcıya form, diğerlerine bilgi. */
function SidePanel({ view, signedIn }: { view: BriefView; signedIn: boolean }) {
  if (view.isOwner)
    return (
      <>
        <h2 className="font-display text-[20px] font-medium">
          Başvurular ({view.brief.applications})
        </h2>
        <ApplicationList applications={view.applications} />
      </>
    );
  if (view.mine) {
    const status = APPLICATION_STATUS[view.mine.status];
    return (
      <>
        <h2 className="font-display text-[20px] font-medium">Başvurun</h2>
        <p className="font-display font-semibold tabular-nums">
          {formatTRY(view.mine.priceKurus)}
        </p>
        <p className="text-[14px] text-muted">{view.mine.message}</p>
        <Badge variant={status.variant}>{status.label}</Badge>
      </>
    );
  }
  if (view.canApply) return <ApplicationForm briefId={view.brief.id} />;
  if (!view.open)
    return <p className="text-muted">Bu ilanın son günü geçti.</p>;
  if (signedIn)
    return (
      <p className="text-muted">
        İlanlara influencer ve alan sahibi hesapları başvurabilir.
      </p>
    );
  return (
    <>
      <p className="text-muted">
        Başvurmak için influencer ya da alan sahibi hesabıyla giriş yap.
      </p>
      <Button href={`/giris?next=%2Filanlar%2F${view.brief.id}`}>
        Giriş yap
      </Button>
    </>
  );
}
