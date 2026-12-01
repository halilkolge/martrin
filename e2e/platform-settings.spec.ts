import "dotenv/config";

import { randomInt } from "node:crypto";

import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import postgres from "postgres";

const sql = postgres(
  process.env.DATABASE_URL ??
    "postgres://martrin:martrin@localhost:5432/martrin",
  { max: 1, idle_timeout: 5 },
);
// Seed'deki rol test hesabı (docs/test-kullanicilari.md, #109).
const ADMIN = "test.yonetici@martrin.example";
const PASSWORD = "Martrin-Test-2026";

// Aynı ayarları değiştirdikleri için sırayla.
test.describe.configure({ mode: "serial" });

async function resetSettings() {
  await sql`delete from platform_setting_changes`;
  await sql`delete from platform_settings`;
}

async function signIn(page: Page) {
  await page.setExtraHTTPHeaders({
    "x-forwarded-for": `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`,
  });
  await page.goto("/giris");
  await page.getByLabel("E-posta").fill(ADMIN);
  await page.getByLabel("Şifre").fill(PASSWORD);
  await page.getByRole("button", { name: "Giriş yap" }).click();
  await expect(page.getByRole("button", { name: "Çıkış yap" })).toBeVisible();
}

test.describe("platform ayarları", () => {
  test.beforeAll(resetSettings);

  test("yönetici eşiği değiştirir, günlüğe yazılır; değişmeyen kayıt günlüğe yazılmaz", async ({
    page,
  }) => {
    await signIn(page);
    await page.goto("/yonetim");
    const threshold = page.getByLabel("Influencer minimum takipçi");
    await expect(threshold).toHaveValue("5.000");
    await expect(page.getByText("Henüz değişiklik yok.")).toBeVisible();

    await threshold.fill("6.000");
    await page.getByRole("button", { name: "Kaydet" }).click();
    await expect(page.getByText("Ayarlar kaydedildi.")).toBeVisible();
    await expect(
      page.getByText("Influencer minimum takipçi: 5.000 → 6.000"),
    ).toBeVisible();

    await page.getByRole("button", { name: "Kaydet" }).click();
    await expect(page.getByText("Değişiklik yok.")).toBeVisible();
    await expect(page.getByText(/→ 6\.000/)).toHaveCount(1);

    await page
      .getByLabel("Kanıt sonrası otomatik onay süresi (saat)")
      .fill("0");
    await page.getByRole("button", { name: "Kaydet" }).click();
    await expect(
      page.getByText("1 ile 720 saat arasında bir sayı yaz."),
    ).toBeVisible();
  });

  test("yönetim sayfası 360px'e sığar, ciddi erişilebilirlik ihlali yok", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await signIn(page);
    await page.goto("/yonetim");
    await expect(
      page.getByRole("heading", { name: "Değişiklik günlüğü" }),
    ).toBeVisible();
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

  test.afterAll(resetSettings);
});
