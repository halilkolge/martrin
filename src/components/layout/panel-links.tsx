"use client";

import Link from "next/link";

import { authClient } from "@/lib/auth-client";
import { visiblePanelLinks } from "@/lib/permissions";

const LINK_CLASS = "text-white/75 transition hover:text-lime";

/**
 * Mobil menüdeki panel bağlantıları: yalnız oturumdaki rolün açabileceği paneller.
 * Bu süzme kolaylık içindir; asıl koruma sayfalardaki requireRole'dadır.
 */
export function PanelLinks() {
  const { data } = authClient.useSession();
  const links = visiblePanelLinks(data?.user.role);

  return (
    <>
      {links.map((link) => (
        <li key={link.href}>
          <Link href={link.href} className={LINK_CLASS}>
            {link.label}
          </Link>
        </li>
      ))}
      <li>
        <Link href="/iletisim" className={LINK_CLASS}>
          İletişim
        </Link>
      </li>
    </>
  );
}
