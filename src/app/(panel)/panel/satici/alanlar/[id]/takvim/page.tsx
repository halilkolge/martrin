import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { OwnerCalendar } from "@/components/seller/owner-calendar";
import { todayInIstanbul } from "@/lib/availability";
import { requireRole } from "@/server/auth/session";
import { getOwnerCalendar } from "@/server/spaces/availability";

export const metadata: Metadata = {
  title: "Takvim | Martrin",
  robots: { index: false },
};

type PageProps = { params: Promise<{ id: string }> };

export default async function SpaceCalendarPage({ params }: PageProps) {
  const { id } = await params;
  const user = await requireRole(`/panel/satici/alanlar/${id}/takvim`);
  const calendar = await getOwnerCalendar(user.id, id);
  if (!calendar) notFound();

  return (
    <div className="mx-auto grid w-full max-w-3xl gap-6 px-4 py-8 sm:px-8">
      <nav aria-label="Konum" className="text-[14px] text-muted">
        <Link href="/panel/satici" className="underline">
          Satıcı paneli
        </Link>
      </nav>
      <h1 className="text-balance font-display text-[28px] font-semibold leading-tight tracking-tight md:text-[34px]">
        {calendar.space.title} · Takvim
      </h1>
      <OwnerCalendar
        spaceId={calendar.space.id}
        busy={calendar.busy}
        blocks={calendar.blocks}
        options={calendar.options}
        today={todayInIstanbul()}
      />
    </div>
  );
}
