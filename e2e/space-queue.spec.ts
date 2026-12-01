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
const ADMIN = "test.yonetici@martrin.example";
const OWNER = "test.alansahibi@martrin.example";
const PASSWORD = "Martrin-Test-2026";
const created: string[] = [];

test.describe.configure({ mode: "serial" });

async function pendingSpace(label: string) {
  const title = `E2E Kuyruk ${label} ${randomUUID().slice(0, 6)}`;
  const [row] = await sql<{ id: string }[]>`
    insert into spaces (owner_id, title, type, city, district, location, width_cm, height_cm, lit, digital, print_option, est_daily_views, status)
    select id, ${title}, 'billboard', 'Test şehri', 'Test ilçesi',
      ST_SetSRID(ST_MakePoint(29.0, 41.04), 4326), 1200, 400, true, false, 'extra', 1, 'pending'
    from users where email = ${OWNER} returning id`;
  if (!row) throw new Error("Seed eksik: pnpm db:seed.");
  created.push(row.id);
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

test.describe("alan onay kuyruğu", () => {
  test("yönetici onaylar ve gerekçeyle reddeder; alan sahibi gerekçeyi görür", async ({
    page,
  }) => {
    const approve = await pendingSpace("Onay");
    const reject = await pendingSpace("Red");
    await signIn(page, ADMIN);
    await page.goto("/yonetim");

    const approveItem = page.locator(`[data-queue-space-id="${approve.id}"]`);
    await expect(approveItem).toContainText(`Yeni alan: ${approve.title}`);
    await approveItem.getByRole("button", { name: "Onayla" }).click();
    await expect(page.getByRole("main").getByRole("status")).toHaveText(
      "Onaylandı.",
    );
    expect((await page.goto(`/alan/${approve.id}`))?.status()).toBe(200);

    await page.goto("/yonetim");
    const rejectItem = page.locator(`[data-queue-space-id="${reject.id}"]`);
    await rejectItem.getByRole("button", { name: "Reddet" }).click();
    await rejectItem.getByRole("button", { name: "Reddet" }).click();
    await expect(rejectItem).toContainText(
      "Gerekçeyi yaz; alan sahibi görecek.",
    );
    await rejectItem
      .getByLabel("Red gerekçesi")
      .fill("Konum hatalı görünüyor.");
    await rejectItem.getByRole("button", { name: "Reddet" }).click();
    await expect(page.getByRole("main").getByRole("status")).toHaveText(
      "Reddedildi.",
    );
    await expect(rejectItem).toHaveCount(0);

    await page.getByRole("button", { name: "Çıkış yap" }).click();
    // Çıkış bitmeden giriş sayfasına geçilirse istek yarıda kalır ve eski oturum sürer.
    await expect(
      page.getByRole("banner").getByRole("link", { name: "Giriş yap" }),
    ).toBeVisible();
    await signIn(page, OWNER);
    await page.goto("/panel/satici");
    const row = page.locator(`[data-owned-space-id="${reject.id}"]`);
    await expect(row).toContainText("Reddedildi");
    await expect(row).toContainText("Red gerekçesi: Konum hatalı görünüyor.");
  });

  test("yönetim sayfası 360px'e sığar, ciddi erişilebilirlik ihlali yok", async ({
    page,
  }) => {
    await pendingSpace("Mobil");
    await page.setViewportSize({ width: 360, height: 800 });
    await signIn(page, ADMIN);
    await page.goto("/yonetim");
    await expect(
      page.getByRole("heading", { name: "Onay ve moderasyon kuyruğu" }),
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

  test.afterAll(async () => {
    if (created.length)
      await sql`delete from spaces where id in ${sql(created)}`;
  });
});
