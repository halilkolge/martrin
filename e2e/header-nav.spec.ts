import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// Header bağlantıları gerçek sayfalara gider (#128).
const LINKS = [
  ["Reklam alanları", /\/alanlar$/],
  ["Influencer'lar", /\/influencerlar$/],
  ["İlanlar & ihaleler", /\/ilanlar$/],
  ["Ücretler", /\/ucretler$/],
  ["Keşfet", /:\d+\/$/],
] as const;

async function expectPage(page: Page, url: RegExp) {
  await expect(page).toHaveURL(url);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
}

test.describe("header gezinme", () => {
  test("masaüstü menü, logo ve Sepet doğru sayfaları açar", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/ucretler");
    const header = page.getByRole("banner");
    const menu = header.getByRole("navigation", { name: "Ana menü" });
    await expect(menu.getByRole("link")).toHaveText([
      "Keşfet",
      "Reklam alanları",
      "Influencer'lar",
      "İlanlar & ihaleler",
      "Ücretler",
    ]);
    for (const [label, url] of LINKS) {
      await menu.getByRole("link", { name: label }).click();
      await expectPage(page, url);
    }

    await page.goto("/alanlar");
    await header.getByRole("link", { name: "Martrin ana sayfa" }).click();
    await expectPage(page, /:\d+\/$/);

    await header.getByRole("link", { name: "Sepet" }).click();
    await expectPage(page, /\/sepet$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Kampanya sepeti",
    );
    await page
      .getByRole("main")
      .getByRole("link", { name: "Alanlara" })
      .click();
    await expectPage(page, /\/alanlar$/);
  });

  test("mobil menüde aynı bağlantılar çalışır", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto("/");
    const menu = page.getByRole("navigation", { name: "Mobil menü" });
    for (const [label, url] of LINKS) {
      await menu.getByRole("link", { name: label, exact: true }).click();
      await expectPage(page, url);
    }
  });

  test("sepet sayfası 360px'e sığar, ciddi erişilebilirlik ihlali yok", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto("/sepet");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(360);
    const results = await new AxeBuilder({ page }).analyze();
    expect(
      results.violations.filter(
        (violation) =>
          violation.impact === "serious" || violation.impact === "critical",
      ),
    ).toEqual([]);
  });
});
