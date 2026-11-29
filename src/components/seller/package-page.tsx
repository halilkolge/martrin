import Link from "next/link";

import type { OwnPackage } from "@/server/influencers/owner";

import { PackageForm } from "./package-form";

export function PackagePage({
  title,
  item,
  justCreated = false,
}: {
  title: string;
  item: OwnPackage | null;
  justCreated?: boolean;
}) {
  return (
    <div className="mx-auto grid w-full max-w-3xl gap-6 px-4 py-8 sm:px-8">
      <nav aria-label="Konum" className="text-[14px] text-muted">
        <Link href="/panel/satici" className="underline">
          Satıcı paneli
        </Link>
      </nav>
      <h1 className="text-balance font-display text-[28px] font-semibold leading-tight tracking-tight md:text-[34px]">
        {title}
      </h1>
      <PackageForm item={item} justCreated={justCreated} />
    </div>
  );
}
