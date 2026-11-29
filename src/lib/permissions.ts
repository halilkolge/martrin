export const ROLES = [
  "advertiser",
  "influencer",
  "space_owner",
  "agency",
  "admin",
] as const;

export type Role = (typeof ROLES)[number];

export type PanelLink = { href: string; label: string; roles: readonly Role[] };

/** Korumalı sayfalar ve onları görebilen roller (#11). Tabloda olmayan yol herkese açıktır. */
export const PANEL_LINKS: readonly PanelLink[] = [
  {
    href: "/panel/reklam-veren",
    label: "Reklam veren paneli",
    roles: ["advertiser", "agency", "admin"],
  },
  {
    href: "/panel/satici",
    label: "Satıcı paneli",
    roles: ["influencer", "space_owner", "admin"],
  },
  {
    href: "/panel/ekip",
    label: "Ekibim",
    roles: ["influencer", "space_owner", "agency", "admin"],
  },
  {
    href: "/panel/kazanc",
    label: "Kazanç defteri",
    roles: ["influencer", "space_owner", "admin"],
  },
  { href: "/yonetim", label: "Yönetim", roles: ["admin"] },
];

function ruleFor(path: string): PanelLink | undefined {
  return PANEL_LINKS.find(
    (link) => path === link.href || path.startsWith(`${link.href}/`),
  );
}

/** Rolün yola erişip erişemeyeceğini söyler; bilinmeyen rol korumalı yola erişemez. */
export function canAccess(
  role: string | null | undefined,
  path: string,
): boolean {
  const rule = ruleFor(path);
  if (!rule) return true;
  return rule.roles.some((allowed) => allowed === role);
}

/** Menüde gösterilecek panel bağlantıları (yalnız kolaylık; güvenlik sunucudaki requireRole'dadır). */
export function visiblePanelLinks(role: string | null | undefined) {
  return PANEL_LINKS.filter((link) => canAccess(role, link.href));
}
