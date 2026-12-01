import "dotenv/config";

import { randomInt, randomUUID } from "node:crypto";

import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import postgres from "postgres";

const sql = postgres(
  process.env.DATABASE_URL ??
    "postgres://martrin:martrin@localhost:5432/martrin",
  // Boşta kalınca kendiliğinden kapanır: afterAll'da kapatmak, aynı işçinin
  // dosyadan sonra alacağı testleri kapalı bağlantıyla bırakıyordu.
  { max: 1, idle_timeout: 5 },
);
// Seed'deki rol test hesapları (docs/test-kullanicilari.md, #109).
const OWNER = "test.alansahibi@martrin.example";
const INFLUENCER = "test.influencer@martrin.example";
const PASSWORD = "Martrin-Test-2026";
const createdSpaces: string[] = [];

async function createSpace(digital: boolean) {
  const title = `E2E ${digital ? "Ekran" : "Billboard"} ${randomUUID().slice(0, 8)}`;
  const [row] = await sql<{ id: string }[]>`
    insert into spaces (owner_id, title, type, city, district, location, width_cm, height_cm, lit, digital, print_option, est_daily_views, status)
    select u.id, ${title}, ${digital ? "dooh" : "billboard"}, 'İstanbul', 'Beşiktaş',
      ST_SetSRID(ST_MakePoint(29.0, 41.04), 4326), 1200, 400, true, ${digital}, 'extra', 1000, 'active'
    from users u where u.email = ${OWNER}
    returning id`;
  if (!row) throw new Error("Test alanı eklenemedi; pnpm db:seed çalıştır.");
  await sql`insert into space_prices (space_id, unit, price_kurus) values (${row.id}, 'day', 1000000)`;
  createdSpaces.push(row.id);
  return { id: row.id, title };
}

async function signIn(page: Page, email: string) {
  await page.setExtraHTTPHeaders({
    "x-forwarded-for": `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`,
  });
  await page.goto("/giris");
  await page.getByLabel("E-posta").fill(email);
  await page.getByLabel("Şifre").fill(PASSWORD);
  await page.getByRole("button", { name: "Giriş yap" }).click();
  await expect(page.getByRole("button", { name: "Çıkış yap" })).toBeVisible();
}

function priceInput(page: Page, unit: string) {
  return page.getByLabel(`Fiyat (₺) · ${unit}`);
}

test.describe("alan fiyat birimleri", () => {
  test("alan sahibi birimleri düzenler, detay sayfası yeni fiyatları gösterir", async ({
    page,
  }) => {
    const space = await createSpace(false);
    await signIn(page, OWNER);
    await page.goto("/panel/satici");
    await expect(
      page.getByRole("heading", { name: "İlanlarım" }),
    ).toBeVisible();
    await page
      .locator(`[data-owned-space-id="${space.id}"]`)
      .getByRole("link", { name: "Fiyatları düzenle" })
      .click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      `${space.title} · Fiyatlar`,
    );

    await page.getByLabel("gün", { exact: true }).uncheck();
    await page.getByRole("button", { name: "Kaydet" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toHaveText(
      "En az bir fiyat birimi seç.",
    );

    await page.getByLabel("hafta", { exact: true }).check();
    await priceInput(page, "hafta").fill("78.000");
    await page.getByLabel("ay", { exact: true }).check();
    await priceInput(page, "ay").fill("225.000");
    await page.getByRole("button", { name: "Kaydet" }).click();
    await expect(page.getByRole("main").getByRole("status")).toHaveText(
      "Fiyatlar kaydedildi.",
    );

    await page.goto(`/alan/${space.id}`);
    // Alan detay sayfasında iç içe iki <main> var (ayrı kusur); dıştakini al.
    const main = page.getByRole("main").first();
    await expect(main).toContainText("₺78.000");
    await expect(main).toContainText("₺225.000");
    await expect(main).not.toContainText("₺10.000");
  });

  test("başkasının alanı 404; influencer İlanlarım bölümünü görmez", async ({
    page,
  }) => {
    const [other] = await sql<{ id: string }[]>`
      select s.id from spaces s join users u on u.id = s.owner_id
      where u.email = 'bogazici@martrin.example' limit 1`;
    expect(other).toBeDefined();
    await signIn(page, OWNER);
    const response = await page.goto(
      `/panel/satici/alanlar/${other?.id}/fiyatlar`,
    );
    expect(response?.status()).toBe(404);

    await page.getByRole("button", { name: "Çıkış yap" }).click();
    // Çıkış bitmeden giriş sayfasına geçilirse istek yarıda kalır ve eski oturum sürer.
    await expect(
      page.getByRole("banner").getByRole("link", { name: "Giriş yap" }),
    ).toBeVisible();
    await signIn(page, INFLUENCER);
    await page.goto("/panel/satici");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Satıcı paneli",
    );
    await expect(page.getByRole("heading", { name: "İlanlarım" })).toHaveCount(
      0,
    );
  });

  test("dijital alanda spot bilgisi kaydedilir; dijital olmayan alanda spot alanı yok", async ({
    page,
  }) => {
    const screen = await createSpace(true);
    const billboard = await createSpace(false);
    await signIn(page, OWNER);

    await page.goto(`/panel/satici/alanlar/${billboard.id}/fiyatlar`);
    await expect(page.getByLabel("Spot süresi (saniye)")).toHaveCount(0);
    await expect(page.getByLabel("spot", { exact: true })).toHaveCount(0);

    await page.goto(`/panel/satici/alanlar/${screen.id}/fiyatlar`);
    await page.getByLabel("spot", { exact: true }).check();
    await priceInput(page, "spot").fill("450");
    await page.getByLabel("Spot süresi (saniye)").fill("15");
    await page.getByLabel("Saatlik gösterim").fill("6");
    await page.getByRole("button", { name: "Kaydet" }).click();
    await expect(page.getByRole("main").getByRole("status")).toHaveText(
      "Fiyatlar kaydedildi.",
    );

    await page.goto(`/alan/${screen.id}`);
    await expect(page.getByRole("main").first()).toContainText(
      "15 sn · saatte 6 gösterim",
    );
  });

  test("fiyat sayfası 360px'e sığar ve ciddi erişilebilirlik ihlali yok", async ({
    page,
  }) => {
    const screen = await createSpace(true);
    await page.setViewportSize({ width: 360, height: 800 });
    await signIn(page, OWNER);
    await page.goto(`/panel/satici/alanlar/${screen.id}/fiyatlar`);
    await expect(page.getByRole("button", { name: "Kaydet" })).toBeVisible();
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
    if (createdSpaces.length)
      await sql`delete from spaces where id in ${sql(createdSpaces)}`;
  });
});
