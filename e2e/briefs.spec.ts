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
const ADVERTISER = "test.reklamveren@martrin.example";
const INFLUENCER = "test.influencer@martrin.example";
const OWNER = "test.alansahibi@martrin.example";
const PASSWORD = "Martrin-Test-2026";
const TITLE = `E2E ilanı ${randomUUID().slice(0, 8)}`;

function inDays(days: number) {
  const date = new Date(Date.now() + days * 86_400_000);
  return date.toISOString().slice(0, 10);
}

async function signIn(page: Page, email: string, next = "/ilanlar") {
  await page.setExtraHTTPHeaders({
    "x-forwarded-for": `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`,
  });
  await page.goto(`/giris?next=${encodeURIComponent(next)}`);
  await page.getByLabel("E-posta").fill(email);
  await page.getByLabel("Şifre").fill(PASSWORD);
  await page.getByRole("button", { name: "Giriş yap" }).click();
  await expect(page.getByRole("button", { name: "Çıkış yap" })).toBeVisible();
}

async function signOut(page: Page) {
  await page.getByRole("button", { name: "Çıkış yap" }).click();
  await expect(
    page.getByRole("banner").getByRole("link", { name: "Giriş yap" }),
  ).toBeVisible();
}

const side = (page: Page) => page.getByRole("main");

test.describe("ilanlar ve başvurular (#34)", () => {
  test.describe.configure({ mode: "serial" });

  test("reklam veren ilan açar, influencer başvurur, reklam veren kabul eder", async ({
    page,
  }) => {
    await signIn(page, ADVERTISER);
    await page.getByRole("link", { name: "+ İlan aç" }).click();
    await expect(page).toHaveURL(/\/ilanlar\/yeni$/);

    await page.getByLabel("Başlık").fill(TITLE);
    await page.getByLabel("Ne istiyorsun?").fill("E2E test açıklaması.");
    await page.getByLabel("Şehir").selectOption("İzmir");
    await page.getByLabel("Son başvuru günü").fill(inDays(10));
    await page.getByLabel("Bütçe alt sınır (₺)").fill("50.000");
    await page.getByLabel("Bütçe üst sınır (₺)").fill("25.000");
    await page.getByRole("button", { name: "İlanı yayınla" }).click();
    await expect(page.getByText("En az bir kanal seç.")).toBeVisible();
    await expect(
      page.getByText("Üst sınır alt sınırdan küçük olamaz."),
    ).toBeVisible();

    await page.getByLabel("Instagram").check();
    await page.getByLabel("Billboard").check();
    await page.getByLabel("Bütçe üst sınır (₺)").fill("80.000");
    await page.getByRole("button", { name: "İlanı yayınla" }).click();
    await expect(page).toHaveURL(/\/ilanlar\/[0-9a-f-]{36}$/);
    const briefUrl = page.url();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(TITLE);
    await expect(side(page)).toContainText("Başvurular (0)");
    await expect(side(page)).toContainText("₺50.000 – ₺80.000");

    await page.goto("/ilanlar");
    await expect(
      page.getByRole("link", { name: new RegExp(TITLE) }),
    ).toBeVisible();

    await signOut(page);
    await signIn(page, INFLUENCER, new URL(briefUrl).pathname);
    await page.getByLabel("Fiyatın (₺)").fill("30.000");
    await page.getByLabel("Ne sunuyorsun?").fill("2 Reels + 3 Story");
    await page.getByRole("button", { name: "Başvuruyu gönder" }).click();
    await expect(page.getByRole("heading", { name: "Başvurun" })).toBeVisible();
    await expect(side(page)).toContainText("Karar bekliyor");

    await signOut(page);
    await signIn(page, ADVERTISER, new URL(briefUrl).pathname);
    await expect(side(page)).toContainText("Başvurular (1)");
    await expect(side(page)).toContainText("2 Reels + 3 Story");
    // Sayfa etkileşime hazır olmadan yapılan tıklama boşa gider: sonuç görünene kadar yeniden dene.
    await expect(async () => {
      const accept = page.getByRole("button", { name: "Kabul et" });
      if (await accept.isVisible()) await accept.click();
      await expect(side(page)).toContainText("Kabul edildi", { timeout: 3000 });
    }).toPass({ timeout: 20_000 });
  });

  test("ilan açmayı yalnız reklam veren ve ajans görür", async ({ page }) => {
    await page.goto("/ilanlar/yeni");
    await expect(page).toHaveURL(/\/giris\?next=%2Filanlar%2Fyeni$/);

    await signIn(page, OWNER, "/ilanlar");
    const response = await page.goto("/ilanlar/yeni");
    expect(response?.status()).toBe(403);
  });

  test("ilan sayfaları 360px'e sığar, ciddi erişilebilirlik ihlali yok", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await signIn(page, ADVERTISER);
    const [brief] = await sql<{ id: string }[]>`
      select id from briefs order by created_at limit 1`;
    for (const path of ["/ilanlar", "/ilanlar/yeni", `/ilanlar/${brief?.id}`]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        path,
      ).toBeLessThanOrEqual(360);
      const results = await new AxeBuilder({ page }).analyze();
      expect(
        results.violations.filter(
          (violation) =>
            violation.impact === "serious" || violation.impact === "critical",
        ),
        path,
      ).toEqual([]);
    }
  });

  test.afterAll(async () => {
    await sql`delete from briefs where title = ${TITLE}`;
  });
});
