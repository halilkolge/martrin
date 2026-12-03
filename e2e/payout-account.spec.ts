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
const EMAIL = `odeme.${randomUUID().slice(0, 8)}@ornek.test`;
const PASSWORD = "Odeme-Testi-2026";
// IBAN kayıt kuruluşunun Türkiye örneği; gerçek hesap değil.
const IBAN = "TR33 0006 1005 1978 6457 8413 26";

async function freshIp(page: Page) {
  await page.setExtraHTTPHeaders({
    "x-forwarded-for": `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`,
  });
}

test.describe("ödeme bilgileri (#141)", () => {
  test("satıcı IBAN'ı şifresiyle kaydeder; ekranda yalnız son 4 hane görünür", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await freshIp(page);
    await page.goto("/kayit");
    await page
      .getByRole("radio", { name: "Reklam alanım var (billboard, ekran)" })
      .check();
    await page.getByLabel("Ad soyad ya da marka adı").fill("Ödeme Deneme");
    await page.getByLabel("E-posta").fill(EMAIL);
    await page.getByLabel("Şifre").fill(PASSWORD);
    await page.getByRole("button", { name: "Hesap aç" }).click();
    await expect(page).toHaveURL(/\/panel\/satici$/, { timeout: 15_000 });

    await page
      .getByRole("navigation", { name: "Panel menüsü" })
      .getByRole("link", { name: "Ödeme bilgileri" })
      .click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Ödeme bilgileri",
    );

    await page.getByLabel("Ödeme türü").selectOption("individual");
    await page.getByLabel("IBAN").fill("TR33 0006 1005 1978 6457 8413 27");
    await page.getByLabel("Şifren").fill(PASSWORD);
    await page.getByRole("button", { name: "Kaydet" }).click();
    await expect(
      page.getByText("IBAN geçersiz görünüyor. Rakamları kontrol et."),
    ).toBeVisible();

    await page.getByLabel("IBAN").fill(IBAN);
    await page.getByLabel("Şifren").fill("Yanlis-Sifre-2026");
    await page.getByRole("button", { name: "Kaydet" }).click();
    await expect(
      page.getByText("Şifre yanlış. Hesabına giriş yaptığın şifreyi yaz."),
    ).toBeVisible();

    await page.getByLabel("Şifren").fill(PASSWORD);
    await page.getByRole("button", { name: "Kaydet" }).click();
    await expect(page.getByText("Ödeme bilgilerin kaydedildi.")).toBeVisible();
    await expect(page.locator("[data-payout-summary]")).toContainText(
      "•• 1326",
    );
    await page.reload();
    const html = await page.content();
    expect(html).not.toContain("TR330006100519786457841326");
    expect(html).not.toContain("0006 1005 1978");
    const [row] = await sql<{ iban_encrypted: string }[]>`
      select p.iban_encrypted from payout_accounts p
      join users u on u.id = p.user_id where u.email = ${EMAIL}`;
    expect(row?.iban_encrypted).not.toContain("TR33");

    const results = await new AxeBuilder({ page }).analyze();
    expect(
      results.violations.filter(
        (violation) =>
          violation.impact === "serious" || violation.impact === "critical",
      ),
    ).toEqual([]);
  });

  test("reklam veren ödeme bilgileri sayfasına giremez", async ({ page }) => {
    await freshIp(page);
    await page.goto("/giris");
    await page.getByLabel("E-posta").fill("test.reklamveren@martrin.example");
    await page.getByLabel("Şifre").fill("Martrin-Test-2026");
    await page.getByRole("button", { name: "Giriş yap" }).click();
    await expect(page.getByRole("button", { name: "Çıkış yap" })).toBeVisible({
      timeout: 15_000,
    });
    expect((await page.goto("/panel/satici/odeme"))?.status()).toBe(403);
  });

  test.afterAll(async () => {
    await sql`delete from users where email = ${EMAIL}`;
  });
});
