import type { MetadataRoute } from "next";

import { buildSitemap } from "@/lib/sitemap";
import { siteUrl } from "@/lib/site-url";
import { getSitemapEntries } from "@/server/seo/sitemap-entries";

// İstek anında üretilir: derleme ortamında (CI) veritabanı yok.
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { spaces, handles } = await getSitemapEntries();
  return buildSitemap(siteUrl(), spaces, handles);
}
