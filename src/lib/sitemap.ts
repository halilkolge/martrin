import type { MetadataRoute } from "next";

/** Herkese açık, indekslenecek statik sayfalar (giriş, panel ve yardımcı sayfalar bilerek yok). */
export const PUBLIC_PATHS = [
  "/",
  "/alanlar",
  "/influencerlar",
  "/ucretler",
  "/belediyeler",
  "/emanet-odeme",
  "/yayin-kaniti",
  "/iletisim",
] as const;

/** robots.txt'te kapalı yollar: kişisel, girişe bağlı ve yardımcı sayfalar. */
export const DISALLOWED_PATHS = [
  "/panel/",
  "/yonetim",
  "/api/",
  "/giris",
  "/kayit",
  "/sifremi-unuttum",
  "/sifre-sifirla",
  "/cevrimdisi",
  "/ui",
];

/** Site haritasını kurar: statik sayfalar, aktif alanlar ve influencer profilleri. */
export function buildSitemap(
  base: string,
  spaces: { id: string; updatedAt: Date }[],
  handles: string[],
): MetadataRoute.Sitemap {
  return [
    ...PUBLIC_PATHS.map((path) => ({
      url: `${base}${path === "/" ? "" : path}`,
    })),
    ...spaces.map((space) => ({
      url: `${base}/alan/${space.id}`,
      lastModified: space.updatedAt,
    })),
    ...handles.map((handle) => ({
      url: `${base}/influencer/${encodeURIComponent(handle)}`,
    })),
  ];
}
