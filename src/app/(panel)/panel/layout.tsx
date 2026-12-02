import type { ReactNode } from "react";

import { SellerNav } from "@/components/panel/seller-nav";
import { sellerNav } from "@/lib/permissions";
import { getCurrentUser } from "@/server/auth/session";

/**
 * Satıcı rollerinde panel sayfalarını yan menülü kabuğa alır (#122). Menü yalnız
 * kolaylıktır; her sayfa kendi requireRole kontrolünü yapar.
 */
export default async function PanelLayout({
  children,
}: {
  children: ReactNode;
}) {
  const links = sellerNav((await getCurrentUser())?.role);
  if (!links.length) return children;
  return (
    <div className="mx-auto grid w-full max-w-[1440px] lg:grid-cols-[220px_minmax(0,1fr)] lg:pl-12">
      <SellerNav links={links} />
      <div className="min-w-0">{children}</div>
    </div>
  );
}
