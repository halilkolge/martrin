import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("influencer detayı", () => {
  test("olmayan kullanıcı adı 404 döndürür", async ({ page }) => {
    const response = await page.goto("/influencer/yok-boyle-biri");
    expect(response?.status()).toBe(404);
  });

  test("profil, en ucuz paket ve platform sayısını gösterir", async ({
    page,
  }) => {
    await page.goto("/influencer/elifmutfakta");

    await expect(
      page.getByRole("heading", { name: "Elif Karaca", level: 1 }),
    ).toBeVisible();
    const sidebar = page.getByRole("complementary");
    await expect(sidebar.getByText("₺38.000", { exact: true })).toBeVisible();
    const cheapestPackage = sidebar
      .getByRole("heading", { name: "Paketler" })
      .locator("xpath=following-sibling::div[1]");
    await expect(
      cheapestPackage.getByText("₺38.000", { exact: true }),
    ).toHaveText("₺38.000");
    const platforms = page.getByRole("region", { name: "Platformlar" });
    await expect(platforms).toContainText("Instagram");
    await expect(platforms).toContainText("TikTok");
    await expect(platforms).toContainText("YouTube");
    await expect(platforms.getByRole("link")).toHaveCount(3);
  });

  test("başlık metaverisi profil adını ve kullanıcı adını içerir", async ({
    page,
  }) => {
    await page.goto("/influencer/elifmutfakta");
    await expect(page).toHaveTitle("Elif Karaca (@elifmutfakta) | Martrin");
  });

  test("Teklif al giriş adresine gider", async ({ page }) => {
    await page.goto("/influencer/elifmutfakta");
    await page.getByRole("link", { name: "Teklif al" }).click();
    await expect(page).toHaveURL("/giris?next=%2Finfluencer%2Felifmutfakta");
  });

  test("360px ekranda taşma yapmaz ve ciddi erişilebilirlik ihlali içermez", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto("/influencer/elifmutfakta");

    const scrollWidth = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    expect(scrollWidth).toBeLessThanOrEqual(360);

    const results = await new AxeBuilder({ page }).analyze();
    expect(
      results.violations.filter(
        (violation) =>
          violation.impact === "serious" || violation.impact === "critical",
      ),
    ).toEqual([]);
  });

  test("değerlendirme ve soru sekmelerinde boş durum görünür", async ({
    page,
  }) => {
    await page.goto("/influencer/elifmutfakta");
    await page.getByRole("button", { name: "Değerlendirmeler" }).click();
    await expect(page.getByText("Henüz değerlendirme yok")).toBeVisible();
    await page.getByRole("button", { name: "Sorular" }).click();
    await expect(page.getByText("Henüz soru yok")).toBeVisible();
  });
});
