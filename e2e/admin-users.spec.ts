import "dotenv/config";

import { randomInt, randomUUID } from "node:crypto";

import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import postgres from "postgres";

const sql = postgres(
  process.env.DATABASE_URL ??
    "postgres://martrin:martrin@localhost:5432/martrin",
  { max: 1, idle_timeout: 5 },
);
// Seed'deki rol test hesapları (docs/test-kullanicilari.md).
const ADMIN = "test.yonetici@martrin.example";
const OWNER = "test.alansahibi@martrin.example";
const SEED_PASSWORD = "Martrin-Test-2026";
const PASSWORD = "Askiya-Alma-2026";
const EMAIL = `askiya.${randomUUID().slice(0, 8)}@ornek.test`;

async function freshIp(page: Page) {
  await page.setExtraHTTPHeaders({
    "x-forwarded-for": `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`,
  });
}

async function submitSignIn(page: Page, email: string, password: string) {
  await freshIp(page);
  await page.goto("/giris");
  await page.getByLabel("E-posta").fill(email);
  await page.getByLabel("Şifre").fill(password);
  await page.getByRole("button", { name: "Giriş yap" }).click();
}

async function signIn(page: Page, email: string, password = SEED_PASSWORD) {
  await submitSignIn(page, email, password);
  await expect(page.getByRole("button", { name: "Çıkış yap" })).toBeVisible({
    timeout: 15_000,
  });
}

async function signOut(page: Page) {
  await page.getByRole("button", { name: "Çıkış yap" }).click();
  await expect(
    page.getByRole("banner").getByRole("link", { name: "Giriş yap" }),
  ).toBeVisible();
}

async function openUser(page: Page) {
  await page.goto(`/yonetim/kullanicilar?q=${encodeURIComponent(EMAIL)}`);
  return page.locator(`[data-user-email="${EMAIL}"]`);
}

test.describe("kullanıcı yönetimi (#135)", () => {
  test.describe.configure({ mode: "serial" });

  test("yönetici rol değiştirir, askıya alır; askıdaki kullanıcı giremez", async ({
    page,
  }) => {
    // Kayıt + beş giriş/çıkış: yük altında varsayılan 30 sn yetmiyor.
    test.setTimeout(90_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await freshIp(page);
    await page.goto("/kayit");
    await page.getByLabel("Ad soyad ya da marka adı").fill("Askıya Alma");
    await page.getByLabel("E-posta").fill(EMAIL);
    await page.getByLabel("Şifre").fill(PASSWORD);
    await page.getByRole("button", { name: "Hesap aç" }).click();
    await expect(page).toHaveURL(/\/$/, { timeout: 15_000 });
    await signOut(page);

    await signIn(page, ADMIN);
    await page
      .getByRole("navigation", { name: "Yönetim menüsü" })
      .getByRole("link", { name: "Kullanıcılar" })
      .click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Kullanıcılar",
    );
    // Yöneticinin kendi satırında işlem yok.
    await page.getByLabel("E-posta ya da ad").fill(ADMIN);
    await page.getByRole("button", { name: "Ara" }).click();
    const own = page.locator(`[data-user-email="${ADMIN}"]`);
    await expect(own.getByText("Sen")).toBeVisible();
    await expect(own.getByRole("button")).toHaveCount(0);

    const row = await openUser(page);
    await row.getByLabel(`Rol · ${EMAIL}`).selectOption("influencer");
    await row.getByRole("button", { name: "Rolü kaydet" }).click();
    await expect(row.getByText("Rol değişti.")).toBeVisible();
    const [user] = await sql<{ role: string }[]>`
      select role from users where email = ${EMAIL}`;
    expect(user?.role).toBe("influencer");

    await row.getByRole("button", { name: "Askıya al" }).click();
    await expect(row.getByText("Askıya alındı.")).toBeVisible();
    await expect(row.getByText("Askıda", { exact: true })).toBeVisible();
    await expect(page.getByText(`${EMAIL} · askıya alındı`)).toBeVisible();
    await signOut(page);

    await submitSignIn(page, EMAIL, PASSWORD);
    await expect(page.getByRole("main").getByRole("alert")).toContainText(
      "Hesabın askıya alındı.",
    );

    await signIn(page, ADMIN);
    const again = await openUser(page);
    await again.getByRole("button", { name: "Askıdan çıkar" }).click();
    await expect(again.getByText("Askıdan çıkarıldı.")).toBeVisible();
    await signOut(page);
    await signIn(page, EMAIL, PASSWORD);
  });

  test("yönetici olmayan kullanıcılar sayfasına giremez", async ({ page }) => {
    await signIn(page, OWNER);
    expect((await page.goto("/yonetim/kullanicilar"))?.status()).toBe(403);
  });

  test("kullanıcılar sayfası 360px'e sığar, ciddi erişilebilirlik ihlali yok", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await signIn(page, ADMIN);
    await page.goto("/yonetim/kullanicilar");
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

  test.afterAll(async () => {
    await sql`delete from users where email = ${EMAIL}`;
  });
});
