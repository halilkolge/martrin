import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const TITLE = "Taksim Işıklı Billboard";

async function openDetail(page: Page) {
  await page.goto("/alanlar");
  await page.getByRole("link", { name: TITLE, exact: true }).click();
  await expect(page).toHaveURL(/\/alan\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(TITLE);
}

test.describe("alan detay", () => {
  test("geçersiz uuid ve olmayan id 404 döner", async ({ page }) => {
    for (const id of ["gecersiz-id", "00000000-0000-4000-8000-000000000000"]) {
      const response = await page.goto(`/alan/${id}`);
      expect(response?.status()).toBe(404);
    }
  });

  test("birim ve tarih seçilince toplam doğru görünür", async ({ page }) => {
    await openDetail(page);
    await page.getByLabel("Fiyat birimi").selectOption("week");
    await page.getByLabel("Başlangıç").fill("2026-12-01");
    await page.getByLabel("Bitiş").fill("2026-12-08");

    // Taksim haftalık 78.000 TL; 8 gün = 2 hafta.
    await expect(page.getByTestId("space-quote-total")).toHaveText("₺156.000");
    await expect(
      page.getByRole("link", { name: "Sepete ekle" }),
    ).toHaveAttribute("href", /^\/giris\?next=%2Falan%2F/);
  });

  test("haritada tek pin vardır", async ({ page }) => {
    await openDetail(page);
    await expect(page.locator(".leaflet-marker-icon")).toHaveCount(1);
  });

  test("360px ekranda taşma yok ve ciddi erişilebilirlik ihlali yok", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await openDetail(page);
    await expect(page.locator(".leaflet-marker-icon")).toHaveCount(1);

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
});
