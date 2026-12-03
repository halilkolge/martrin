import type { ReactNode } from "react";

import { PanelNav } from "@/components/panel/panel-nav";
import { getCurrentUser } from "@/server/auth/session";

const ADMIN_NAV = [
  { href: "/yonetim", label: "Ayarlar ve onaylar" },
  { href: "/yonetim/kullanicilar", label: "Kullanıcılar" },
];

/** Yönetim bölümlerinin menüsü (#134); yalnız yöneticiye görünür. Her sayfa kendi requireRole kontrolünü yapar. */
export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  if ((await getCurrentUser())?.role !== "admin") return children;
  return (
    <div className="mx-auto grid w-full max-w-[1440px] lg:grid-cols-[220px_minmax(0,1fr)] lg:pl-12">
      <PanelNav links={ADMIN_NAV} label="Yönetim menüsü" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}
