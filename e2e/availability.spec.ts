import "dotenv/config";

import { randomInt, randomUUID } from "node:crypto";

import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import postgres from "postgres";

import { addDays, formatDay, todayInIstanbul } from "../src/lib/availability";

const sql = postgres(
  process.env.DATABASE_URL ??
    "postgres://martrin:martrin@localhost:5432/martrin",
  { max: 1, idle_timeout: 5 },
);
// Seed'deki rol test hesapları (docs/test-kullanicilari.md, #109).
const OWNER = "test.alansahibi@martrin.example";
const ADVERTISER = "test.reklamveren@martrin.example";
const PASSWORD = "Martrin-Test-2026";
const created: string[] = [];
const day = (offset: number) => addDays(todayInIstanbul(), offset);

test.describe.configure({ mode: "serial" });

async function activeSpace() {
  const title = `E2E Takvim ${randomUUID().slice(0, 6)}`;
  const [row] = await sql<{ id: string }[]>`
    insert into spaces (owner_id, title, type, city, district, location, width_cm, height_cm, lit, digital, print_option, est_daily_views, status)
    select id, ${title}, 'billboard', 'Test şehri', 'Test ilçesi',
      ST_SetSRID(ST_MakePoint(29.0, 41.04), 4326), 1200, 400, true, false, 'extra', 1, 'active'
    from users where email = ${OWNER} returning id`;
  if (!row) throw new Error("Seed eksik: pnpm db:seed.");
  created.push(row.id);
  await sql`insert into space_prices (space_id, unit, price_kurus) values (${row.id}, 'day', 100000)`;
  return row.id;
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

async function signOut(page: Page) {
  await page.getByRole("button", { name: "Çıkış yap" }).click();
  // Çıkış bitmeden giriş sayfasına geçilirse istek yarıda kalır ve eski oturum sürer.
  await expect(
    page.getByRole("banner").getByRole("link", { name: "Giriş yap" }),
  ).toBeVisible();
}

/** Takvimde günün hücresi; gün sonraki aydaysa takvim ileri alınır. */
async function cell(page: Page, date: string) {
  if (date.slice(0, 7) > todayInIstanbul().slice(0, 7))
    await page.getByRole("button", { name: "Sonraki ay ›" }).click();
  return page.locator(`[data-day="${date}"]`);
}

async function pickDates(page: Page, start: string, end: string) {
  await page.getByLabel("Başlangıç tarihi").fill(start);
  await page.getByLabel("Bitiş tarihi").fill(end);
}

test.describe("doluluk takvimi", () => {
  test("alan sahibi bloke eder, reklam veren dolu günü görür ve boş güne opsiyon koyar", async ({
    page,
  }) => {
    // Çok adımlı akış (birden çok giriş/çıkış): yük altında varsayılan 30 sn yetmiyor.
    test.setTimeout(90_000);
    const spaceId = await activeSpace();

    await signIn(page, OWNER);
    await page.goto("/panel/satici");
    await page
      .locator(`[data-owned-space-id="${spaceId}"]`)
      .getByRole("link", { name: "Takvim" })
      .click();
    await expect(page).toHaveURL(`/panel/satici/alanlar/${spaceId}/takvim`);
    await pickDates(page, day(2), day(3));
    await page.getByRole("button", { name: "Tarihleri bloke et" }).click();
    await expect(page.getByText("Bloke edildi.")).toBeVisible();
    await expect(
      page.getByText(`${formatDay(day(2))} – ${formatDay(day(3))}`),
    ).toBeVisible();
    await expect(await cell(page, day(2))).toHaveAttribute(
      "data-status",
      "busy",
    );
    await signOut(page);

    await signIn(page, ADVERTISER);
    await page.goto(`/alan/${spaceId}`);
    await expect(await cell(page, day(3))).toHaveAttribute(
      "data-status",
      "busy",
    );
    await pickDates(page, day(1), day(2));
    await expect(
      page.getByText("Seçtiğin dönem dolu günlerle çakışıyor."),
    ).toBeVisible();
    await page.getByRole("button", { name: "Opsiyon koy (48 saat)" }).click();
    await expect(
      page.getByText("Bu tarihler dolu ya da opsiyonlu. Başka tarih seç."),
    ).toBeVisible();

    await pickDates(page, day(5), day(6));
    await page.getByRole("button", { name: "Opsiyon koy (48 saat)" }).click();
    await expect(page.getByText(/^Opsiyon koyuldu\./)).toBeVisible();
    await expect(page.getByText("Opsiyonun:")).toContainText(formatDay(day(5)));
    await expect(await cell(page, day(6))).toHaveAttribute(
      "data-status",
      "option",
    );
    await signOut(page);

    await signIn(page, OWNER);
    await page.goto(`/panel/satici/alanlar/${spaceId}/takvim`);
    await expect(
      page.getByText(`${formatDay(day(5))} – ${formatDay(day(6))}`),
    ).toContainText("tarihinde düşer");
    await page.getByRole("button", { name: /blokesini kaldır$/ }).click();
    await expect(page.getByText("Bloke kaldırıldı.")).toBeVisible();
    await expect(page.getByText("Bloke edilmiş tarih yok.")).toBeVisible();
  });

  test("girişsiz kullanıcı opsiyon koyamaz; reklam veren opsiyonunu kaldırır", async ({
    page,
  }) => {
    const spaceId = await activeSpace();
    await page.goto(`/alan/${spaceId}`);
    await expect(
      page.getByText("Opsiyon koymak için reklam veren hesabıyla giriş yap."),
    ).toBeVisible();

    await signIn(page, ADVERTISER);
    await page.goto(`/alan/${spaceId}`);
    await pickDates(page, day(1), day(1));
    await page.getByRole("button", { name: "Opsiyon koy (48 saat)" }).click();
    await expect(page.getByText(/^Opsiyon koyuldu\./)).toBeVisible();
    await page.getByRole("button", { name: "Opsiyonu kaldır" }).click();
    await expect(page.getByText("Opsiyon kaldırıldı.")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Opsiyon koy (48 saat)" }),
    ).toBeVisible();
    await expect(await cell(page, day(1))).toHaveAttribute(
      "data-status",
      "free",
    );
  });

  test("iki takvim sayfası 360px'e sığar, ciddi erişilebilirlik ihlali yok", async ({
    page,
  }) => {
    const spaceId = await activeSpace();
    await page.setViewportSize({ width: 360, height: 800 });
    await signIn(page, OWNER);
    for (const path of [
      `/panel/satici/alanlar/${spaceId}/takvim`,
      `/alan/${spaceId}`,
    ]) {
      await page.goto(path);
      await expect(
        page.getByRole("heading", { name: /^Müsaitlik/ }),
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
    }
  });

  test.afterAll(async () => {
    if (created.length)
      await sql`delete from spaces where id in ${sql(created)}`;
  });
});
