import type { Metadata } from "next";
import Link from "next/link";
import { forbidden, redirect } from "next/navigation";

import { BriefForm } from "@/components/briefs/brief-form";
import { todayInIstanbul } from "@/lib/availability";
import { getCurrentUser } from "@/server/auth/session";
import { BRIEF_AUTHORS } from "@/server/briefs/briefs";

export const metadata: Metadata = {
  title: "İlan aç | Martrin",
  robots: { index: false },
};

export default async function NewBriefPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/giris?next=%2Filanlar%2Fyeni");
  if (!(BRIEF_AUTHORS as readonly string[]).includes(user.role)) forbidden();
  return (
    <div className="mx-auto grid w-full max-w-3xl gap-6 px-4 py-8 sm:px-8">
      <nav aria-label="Konum" className="text-[14px] text-muted">
        <Link href="/ilanlar" className="underline">
          İlanlar & ihaleler
        </Link>
      </nav>
      <h1 className="font-display text-[28px] font-semibold leading-tight tracking-tight md:text-[34px]">
        İlan aç
      </h1>
      <BriefForm today={todayInIstanbul()} />
    </div>
  );
}
