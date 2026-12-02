import type { Metadata } from "next";
import Link from "next/link";

import { Card } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Kampanya sepeti | Martrin",
  robots: { index: false },
};

// shortcut: sepete ekleme henüz yok, sayfa her zaman boş durumu gösterir; #31 sepeti bağlar.
export default function CartPage() {
  return (
    <div className="mx-auto grid w-full max-w-[1440px] gap-6 px-4 py-8 sm:px-8 lg:px-12">
      <h1 className="font-display text-[32px] font-semibold leading-none tracking-tight md:text-[40px]">
        Kampanya sepeti
      </h1>
      <Card tone="white" className="text-center text-muted">
        Sepetin boş.{" "}
        <Link href="/alanlar" className="font-bold text-ink underline">
          Alanlara
        </Link>{" "}
        ya da{" "}
        <Link href="/influencerlar" className="font-bold text-ink underline">
          influencer&apos;lara
        </Link>{" "}
        göz at.
      </Card>
    </div>
  );
}
