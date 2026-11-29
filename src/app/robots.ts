import type { MetadataRoute } from "next";

import { DISALLOWED_PATHS } from "@/lib/sitemap";
import { siteUrl } from "@/lib/site-url";

/** Kişisel, girişe bağlı ve yardımcı sayfalar arama motorlarına kapalı. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: DISALLOWED_PATHS },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
