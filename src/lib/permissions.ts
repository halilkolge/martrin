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

/** Girişten sonraki açılış sayfası: satıcı rolleri ve yönetici kendi paneline, diğerleri ana sayfaya. */
export function homeFor(role: string | null | undefined): string {
  if (role === "influencer" || role === "space_owner") return "/panel/satici";
  if (role === "admin") return "/yonetim";
  return "/";
}

export type NavLink = { href: string; label: string };

/** Header'daki baş harf rozetinin hedefi (#125): influencer'da profil, diğer panellilerde panel. */
export function accountLinkFor(
  role: string | null | undefined,
): NavLink | null {
  if (role === "influencer")
    return { href: "/panel/satici/profil", label: "Profilim" };
  const home = homeFor(role);
  return home === "/" ? null : { href: home, label: "Panelim" };
}

const SHARED_SELLER_NAV: readonly NavLink[] = [
  { href: "/panel/satici/odeme", label: "Ödeme bilgileri" },
  { href: "/panel/ekip", label: "Ekibim" },
  { href: "/panel/kazanc", label: "Kazanç defteri" },
];

/** Satıcı panelinin yan menüsü (#122); reklam veren, ajans ve yönetici için boş. */
export function sellerNav(role: string | null | undefined): NavLink[] {
  const overview = { href: "/panel/satici", label: "Genel bakış" };
  if (role === "space_owner")
    return [
      overview,
      { href: "/panel/satici/alanlar/yeni", label: "Yeni alan" },
      ...SHARED_SELLER_NAV,
    ];
  if (role === "influencer")
    return [
      overview,
      { href: "/panel/satici/profil", label: "Profilim" },
      { href: "/panel/satici/paketler/yeni", label: "Yeni paket" },
      ...SHARED_SELLER_NAV,
    ];
  return [];
}

/** Rollerin ekrandaki adları (#135). */
export const ROLE_LABELS: Record<Role, string> = {
  advertiser: "Reklam veren",
  influencer: "Influencer",
  space_owner: "Alan sahibi",
  agency: "Ajans",
  admin: "Yönetici",
};
