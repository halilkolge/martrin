"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/components/ui/utils";
import type { NavLink } from "@/lib/permissions";

/** Satıcı panelinin menüsü: geniş ekranda solda dikey, dar ekranda içeriğin üstünde satır satır (#122). */
export function SellerNav({ links }: { links: NavLink[] }) {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Panel menüsü"
      className="px-4 pt-6 sm:px-8 lg:sticky lg:top-6 lg:self-start lg:px-0 lg:pt-8"
    >
      <ul className="flex flex-wrap gap-2 lg:grid">
        {links.map((link) => {
          const active = pathname === link.href;
          return (
            <li key={link.href}>
              <Link
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center rounded-2xl px-4 font-display text-[15px] transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet",
                  active ? "bg-ink text-white" : "bg-white hover:bg-lime",
                )}
              >
                {link.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
