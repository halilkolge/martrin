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
const PASSWORD = "Panel-Testi-2026";
const createdEmails: string[] = [];

// Her girişe ayrı istemci IP'si: giriş hız sınırı kovaları karışmasın.
async function freshIp(page: Page) {
  await page.setExtraHTTPHeaders({
    "x-forwarded-for": `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`,
  });
}

async function signUp(page: Page, role: string) {
  await freshIp(page);
  const email = `panel.${randomUUID()}@ornek.test`;
  createdEmails.push(email);
  await page.goto("/kayit");
  await page.getByLabel("Ad soyad ya da marka adı").fill("Panel Deneme");
  await page.getByLabel("E-posta").fill(email);
  await page.getByLabel("Şifre").fill(PASSWORD);
  await page.getByRole("button", { name: "Hesap aç" }).click();
  await expect(page).toHaveURL(/\/$/);
  await sql`update users set role = ${role} where email = ${email}`;
  return email;
}

async function signOutAndIn(page: Page, email: string) {
  await page.getByRole("button", { name: "Çıkış yap" }).click();
  await expect(
    page.getByRole("banner").getByRole("link", { name: "Giriş yap" }),
  ).toBeVisible();
  await freshIp(page);
  await page.goto("/giris");
  await page.getByLabel("E-posta").fill(email);
  await page.getByLabel("Şifre").fill(PASSWORD);
  await page.getByRole("button", { name: "Giriş yap" }).click();
}

function panelMenu(page: Page) {
  return page.getByRole("navigation", { name: "Panel menüsü" });
}

test.describe("rol paneli", () => {
  for (const [role, target] of [
    // Profili olmayan influencer önce profilini tamamlar (#125).
    ["influencer", /\/panel\/satici\/profil$/],
    ["space_owner", /\/panel\/satici$/],
    ["admin", /\/yonetim$/],
    ["advertiser", /:\d+\/$/],
  ] as const) {
    test(`${role} girişten sonra kendi açılış sayfasına gider`, async ({
      page,
    }) => {
      const email = await signUp(page, role);
      await signOutAndIn(page, email);
      // /panel sunucuda bir kez daha yönlendirir; yük altında 5 sn yetmeyebiliyor.
      await expect(page).toHaveURL(target, { timeout: 15_000 });
      await expect(panelMenu(page)).toHaveCount(
        role === "influencer" || role === "space_owner" ? 1 : 0,
      );
    });
  }

  test("influencer menüsü bulunulan sayfayı işaretler; header rozeti panele götürür", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await signUp(page, "influencer");
    await page.goto("/panel/satici");
    const menu = panelMenu(page);
    await expect(menu.getByRole("link")).toHaveText([
      "Genel bakış",
      "Profilim",
      "Yeni paket",
      "Ödeme bilgileri",
      "Ekibim",
      "Kazanç defteri",
    ]);
    await expect(
      menu.getByRole("link", { name: "Genel bakış" }),
    ).toHaveAttribute("aria-current", "page");

    await menu.getByRole("link", { name: "Profilim" }).click();
    await expect(page).toHaveURL(/\/panel\/satici\/profil$/);
    await expect(menu.getByRole("link", { name: "Profilim" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(
      menu.getByRole("link", { name: "Genel bakış" }),
    ).not.toHaveAttribute("aria-current", "page");

    await page.goto("/panel/kazanc");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Kazanç defteri",
    );
    await page
      .getByRole("banner")
      .getByRole("link", { name: "Profilim" })
      .click();
    await expect(page).toHaveURL(/\/panel\/satici\/profil$/);
  });

  test("reklam veren panel menüsü ve panel rozeti görmez", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await signUp(page, "advertiser");
    await page.goto("/panel/reklam-veren");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(panelMenu(page)).toHaveCount(0);
    await expect(
      page.getByRole("banner").getByRole("link", { name: "Panelim" }),
    ).toHaveCount(0);
  });

  test("satıcı paneli 360px'e sığar, ciddi erişilebilirlik ihlali yok", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await signUp(page, "space_owner");
    for (const path of ["/panel/satici", "/panel/ekip"]) {
      await page.goto(path);
      await expect(panelMenu(page)).toBeVisible();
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
    if (createdEmails.length)
      await sql`delete from users where email in ${sql(createdEmails)}`;
  });
});
