import { Card } from "@/components/ui/card";

/** İçeriği henüz yazılmamış panelin korumalı kabuğu (#11). */
export function PanelPlaceholder({ title }: { title: string }) {
  return (
    <div className="mx-auto grid w-full max-w-[1440px] gap-6 px-4 py-8 sm:px-8 lg:px-12">
      <h1 className="font-display text-[32px] font-semibold leading-none tracking-tight md:text-[40px]">
        {title}
      </h1>
      <Card tone="white">
        <p className="text-muted">Bu bölüm yakında.</p>
      </Card>
    </div>
  );
}
