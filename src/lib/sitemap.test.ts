import { describe, expect, it } from "vitest";

import { buildSitemap, DISALLOWED_PATHS, PUBLIC_PATHS } from "./sitemap";

describe("buildSitemap", () => {
  const base = "https://martrin.example";
  const updatedAt = new Date("2026-11-29T00:00:00Z");
  const sitemap = buildSitemap(
    base,
    [{ id: "abc", updatedAt }],
    ["elifmutfakta", "ışık ç"],
  );
  const urls = sitemap.map((entry) => entry.url);

  it("statik sayfaları, alanları ve influencer profillerini mutlak URL olarak listeler", () => {
    expect(urls).toContain(base);
    expect(urls).toContain(`${base}/alanlar`);
    expect(urls).toContain(`${base}/alan/abc`);
    expect(urls).toContain(`${base}/influencer/elifmutfakta`);
    expect(urls).toContain(
      `${base}/influencer/${encodeURIComponent("ışık ç")}`,
    );
    expect(urls).toHaveLength(PUBLIC_PATHS.length + 3);
    expect(
      sitemap.find((entry) => entry.url === `${base}/alan/abc`)?.lastModified,
    ).toBe(updatedAt);
  });

  it("kapalı yolları içermez", () => {
    for (const url of urls) {
      const path = url.slice(base.length) || "/";
      expect(
        DISALLOWED_PATHS.some((blocked) => path.startsWith(blocked)),
        path,
      ).toBe(false);
    }
  });

  it("veri yoksa yalnız statik sayfaları döndürür", () => {
    expect(buildSitemap(base, [], [])).toHaveLength(PUBLIC_PATHS.length);
  });
});
