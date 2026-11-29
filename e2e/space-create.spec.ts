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
// Seed'deki rol test hesabı (docs/test-kullanicilari.md, #109).
const OWNER = "test.alansahibi@martrin.example";
const PASSWORD = "Martrin-Test-2026";
const PREFIX = "E2E Yeni Alan";
// Yalnız bu işçinin oluşturduğu alanlar silinir: dosyanın testleri paralel işçilerde koşar.
const created: string[] = [];

async function signIn(page: Page) {
  await page.setExtraHTTPHeaders({
    "x-forwarded-for": `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`,
  });
  await page.goto("/giris");
  await page.getByLabel("E-posta").fill(OWNER);
  await page.getByLabel("Şifre").fill(PASSWORD);
  await page.getByRole("button", { name: "Giriş yap" }).click();
  await expect(page.getByRole("button", { name: "Çıkış yap" })).toBeVisible();
}

const status = (page: Page) => page.getByRole("main").getByRole("status");

test.describe("alan oluşturma", () => {
  test("alan sahibi yeni alanı onaya gönderir; alan yayında değildir ve düzenlenebilir", async ({
    page,
  }) => {
    const title = `${PREFIX} ${randomUUID().slice(0, 8)}`;
    await signIn(page);
    await page.goto("/panel/satici");
    await page.getByRole("link", { name: "+ Yeni alan" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Yeni alan",
    );

    await page.getByLabel("Alan adı").fill(title);
    await page.getByLabel("Tip").selectOption("billboard");
    await page.getByLabel("Baskı").selectOption("extra");
    await page.getByLabel("İl", { exact: true }).fill("İstanbul");
    await page.getByLabel("İlçe").fill("Beşiktaş");
    await page.locator(".leaflet-container").click();
    await expect(page.getByLabel("Enlem")).not.toHaveValue("");
    await page.getByLabel("Enlem").fill("41.043");
    await page.getByLabel("Boylam").fill("29.005");
    await page.getByLabel("Genişlik (m)").fill("12,5");
    await page.getByLabel("Yükseklik (m)").fill("4");
    await page.getByLabel("Yön (isteğe bağlı)").selectOption("Güney");
    await page.getByLabel("Tahmini günlük görüntülenme").fill("45.000");
    await page.getByLabel("Işıklı").check();
    await page.getByRole("button", { name: "Onaya gönder" }).click();

    await expect(page).toHaveURL(
      /\/panel\/satici\/alanlar\/[0-9a-f-]{36}\?gonderildi=1$/,
    );
    await expect(status(page)).toHaveText("Alan onaya gönderildi.");
    const id = new URL(page.url()).pathname.split("/").pop() ?? "";
    created.push(id);

    await page.goto("/panel/satici");
    await expect(page.locator(`[data-owned-space-id="${id}"]`)).toContainText(
      "Onay bekliyor",
    );
    expect((await page.goto(`/alan/${id}`))?.status()).toBe(404);

    await page.goto(`/panel/satici/alanlar/${id}`);
    await page.getByLabel("Alan adı").fill(`${title} düzenlendi`);
    await page.getByRole("button", { name: "Kaydet" }).click();
    await expect(status(page)).toHaveText("Alan kaydedildi.");
  });

  test("başkasının alanı 404; yayındaki alan panelden düzenlenemez", async ({
    page,
  }) => {
    const [other] = await sql<{ id: string }[]>`
      select s.id from spaces s join users u on u.id = s.owner_id
      where u.email = 'bogazici@martrin.example' limit 1`;
    const [active] = await sql<{ id: string }[]>`
      insert into spaces (owner_id, title, type, city, district, location, width_cm, height_cm, lit, digital, print_option, est_daily_views, status)
      select id, ${`${PREFIX} yayında`}, 'billboard', 'Test şehri', 'Test ilçesi',
        ST_SetSRID(ST_MakePoint(29.0, 41.04), 4326), 1200, 400, true, false, 'extra', 1, 'draft'
      from users where email = ${OWNER} returning id`;
    created.push(active?.id ?? "");
    // Yayındaki alan herkese açık listeye girer: bu dosya bu yüzden en son koşan projede (playwright.config.ts).
    await sql`update spaces set status = 'active' where id = ${active?.id ?? ""}`;

    await signIn(page);
    expect(
      (await page.goto(`/panel/satici/alanlar/${other?.id}`))?.status(),
    ).toBe(404);
    await page.goto(`/panel/satici/alanlar/${active?.id}`);
    await expect(page.getByRole("main").first()).toContainText(
      "Yayındaki alanı değiştirmek için bize yaz.",
    );
    await expect(page.getByRole("button", { name: "Kaydet" })).toHaveCount(0);
  });

  test("yeni alan formu 360px'e sığar, ciddi erişilebilirlik ihlali yok", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await signIn(page);
    await page.goto("/panel/satici/alanlar/yeni");
    await expect(page.locator(".leaflet-container")).toBeVisible();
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
    const ids = created.filter(Boolean);
    if (ids.length) await sql`delete from spaces where id in ${sql(ids)}`;
  });
});
