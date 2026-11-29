import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const detailLinkName = "Taksim Işıklı Billboard";

async function openSeedSpace(page: Page) {
  await page.goto("/alanlar");
  await page.getByRole("link", { name: detailLinkName, exact: true }).click();
}

test.describe("alan detayı", () => {
  test("geçersiz UUID ve bulunmayan alan için 404 döndürür", async ({
    page,
  }) => {
    const malformed = await page.goto("/alan/not-a-uuid");
    expect(malformed?.status()).toBe(404);

    const missing = await page.goto(
      "/alan/00000000-0000-0000-0000-000000000000",
    );
    expect(missing?.status()).toBe(404);
  });

  test("birim ve tarih seçildiğinde toplam fiyatı gösterir", async ({
    page,
  }) => {
    await openSeedSpace(page);
    await page.getByLabel("Fiyat birimi").selectOption("week");
    await page.getByLabel("Başlangıç tarihi").fill("2026-12-01");
    await page.getByLabel("Bitiş tarihi").fill("2026-12-07");

    await expect(page.getByText("Toplam: ₺78.000")).toBeVisible();
  });

  test("küçük haritada tek alan pini ve OSM atfı gösterir", async ({
    page,
  }) => {
    await openSeedSpace(page);
    await expect(page.locator(".leaflet-marker-icon")).toHaveCount(1);
    await expect(page.locator(".leaflet-control-attribution")).toContainText(
      "OpenStreetMap katkıcıları",
    );
  });

  test("360px ekranda taşmaz ve ciddi veya kritik a11y ihlali içermez", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await openSeedSpace(page);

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
