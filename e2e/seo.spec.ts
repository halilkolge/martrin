import { expect, test } from "@playwright/test";

test.describe("SEO", () => {
  test("robots.txt kişisel sayfaları kapatır ve site haritasını gösterir", async ({
    request,
  }) => {
    const response = await request.get("/robots.txt");
    expect(response.status()).toBe(200);
    const text = await response.text();
    expect(text).toContain("Disallow: /panel/");
    expect(text).toContain("Disallow: /yonetim");
    expect(text).toContain("Disallow: /api/");
    expect(text).toMatch(/Sitemap: https?:\/\/[^\s]+\/sitemap\.xml/);
  });

  test("sitemap.xml aktif alanları ve influencer profillerini listeler", async ({
    request,
  }) => {
    const response = await request.get("/sitemap.xml");
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain("xml");
    const xml = await response.text();
    expect(xml).toMatch(/<loc>[^<]+\/alan\/[0-9a-f-]{36}<\/loc>/);
    expect(xml).toContain("/influencer/elifmutfakta</loc>");
    expect(xml).not.toContain("/panel");
    expect(xml).not.toContain("/giris");
  });

  test("detay ve liste sayfalarında kanonik adres ve Open Graph var", async ({
    page,
  }) => {
    await page.goto("/influencer/elifmutfakta");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      /\/influencer\/elifmutfakta$/,
    );
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
      "content",
      "Elif Karaca (@elifmutfakta) | Martrin",
    );

    await page.goto("/alanlar");
    await page.getByRole("link", { name: "Taksim Işıklı Billboard" }).click();
    await expect(page).toHaveURL(/\/alan\/[0-9a-f-]{36}$/);
    const id = page.url().split("/alan/")[1];
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      new RegExp(`/alan/${id}$`),
    );
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
      "content",
      "Taksim Işıklı Billboard",
    );

    await page.goto("/alanlar?city=%C4%B0zmir");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      /\/alanlar$/,
    );
  });
});
