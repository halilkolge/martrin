import { randomInt } from "node:crypto";

import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// Seed'deki rol test hesapları (docs/test-kullanicilari.md).
const ADMIN = "test.yonetici@martrin.example";
const OWNER = "test.alansahibi@martrin.example";
const PASSWORD = "Martrin-Test-2026";

async function signIn(page: Page, email: string) {
  await page.setExtraHTTPHeaders({
    "x-forwarded-for": `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`,
  });
  await page.goto("/giris?next=%2Fyonetim");
  await page.getByLabel("E-posta").fill(email);
  await page.getByLabel("Şifre").fill(PASSWORD);
  await page.getByRole("button", { name: "Giriş yap" }).click();
  await expect(page.getByRole("button", { name: "Çıkış yap" })).toBeVisible({
    timeout: 15_000,
  });
}

const adminMenu = (page: Page) =>
  page.getByRole("navigation", { name: "Yönetim menüsü" });

test.describe("yönetim menüsü (#134)", () => {
  test("yönetici menüyü görür, bulunulan sayfa işaretli", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await signIn(page, ADMIN);
    await page.goto("/yonetim");
    await expect(adminMenu(page).getByRole("link")).toHaveText([
      "Ayarlar ve onaylar",
      "Kullanıcılar",
    ]);
    await expect(
      adminMenu(page).getByRole("link", { name: "Ayarlar ve onaylar" }),
    ).toHaveAttribute("aria-current", "page");
    // Satıcı panel menüsü yöneticide görünmez.
    await expect(
      page.getByRole("navigation", { name: "Panel menüsü" }),
    ).toHaveCount(0);
  });

  test("yönetici olmayan menüyü görmez, 403 alır", async ({ page }) => {
    await signIn(page, OWNER);
    expect((await page.goto("/yonetim"))?.status()).toBe(403);
    await expect(adminMenu(page)).toHaveCount(0);
  });

  test("yönetim sayfası 360px'e sığar, ciddi erişilebilirlik ihlali yok", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await signIn(page, ADMIN);
    await page.goto("/yonetim");
    await expect(adminMenu(page)).toBeVisible();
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
