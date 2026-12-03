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
const PASSWORD = "Rol-Testi-2026";
const FORBIDDEN = "Bu sayfayı görme yetkin yok";
const createdEmails: string[] = [];

const PANELS = [
  {
    path: "/panel/reklam-veren",
    title: "Kampanyalarım",
    label: "Reklam veren paneli",
  },
  { path: "/panel/satici", title: "Satıcı paneli", label: "Satıcı paneli" },
  { path: "/panel/ekip", title: "Ekibim", label: "Ekibim" },
  { path: "/panel/kazanc", title: "Kazanç defteri", label: "Kazanç defteri" },
  { path: "/yonetim", title: "Platform ayarları", label: "Yönetim" },
] as const;

// Görevdeki izin tablosu (#11).
const ALLOWED: Record<string, string[]> = {
  advertiser: ["/panel/reklam-veren"],
  agency: ["/panel/reklam-veren", "/panel/ekip"],
  influencer: ["/panel/satici", "/panel/ekip", "/panel/kazanc"],
  space_owner: ["/panel/satici", "/panel/ekip", "/panel/kazanc"],
  admin: PANELS.map((panel) => panel.path),
};

async function setRole(email: string, role: string) {
  await sql`update users set role = ${role} where email = ${email}`;
}

// Her teste ayrı istemci IP'si: giriş hız sınırı kovaları paralel testlerde karışmasın.
async function signUp(page: Page) {
  await page.setExtraHTTPHeaders({
    "x-forwarded-for": `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`,
  });
  const email = `rol.${randomUUID()}@ornek.test`;
  createdEmails.push(email);
  await page.goto("/kayit");
  await page.getByLabel("Ad soyad ya da marka adı").fill("Rol Deneme");
  await page.getByLabel("E-posta").fill(email);
  await page.getByLabel("Şifre").fill(PASSWORD);
  await page.getByRole("button", { name: "Hesap aç" }).click();
  await expect(page).toHaveURL(/\/$/);
  return email;
}

function mobileMenu(page: Page) {
  return page.getByRole("navigation", { name: "Mobil menü" });
}

test.describe("roller ve yetki", () => {
  test("girişsiz kullanıcı girişe yönlenir, giriş sonrası panele döner", async ({
    page,
  }) => {
    const email = await signUp(page);
    await setRole(email, "influencer");
    await page.getByRole("button", { name: "Çıkış yap" }).click();
    await expect(
      page.getByRole("banner").getByRole("link", { name: "Giriş yap" }),
    ).toBeVisible();

    await page.goto("/panel/satici");
    await expect(page).toHaveURL(/\/giris\?next=%2Fpanel%2Fsatici$/);
    await page.getByLabel("E-posta").fill(email);
    await page.getByLabel("Şifre").fill(PASSWORD);
    await page.getByRole("button", { name: "Giriş yap" }).click();
    await expect(page).toHaveURL(/\/panel\/satici$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Satıcı paneli",
    );
  });

  test("her rol yalnız izinli panelleri açar, diğerlerinde 403 alır", async ({
    page,
  }) => {
    // Çok adımlı akış (birden çok giriş/çıkış): yük altında varsayılan 30 sn yetmiyor.
    test.setTimeout(90_000);
    const email = await signUp(page);
    for (const [role, allowed] of Object.entries(ALLOWED)) {
      await setRole(email, role);
      for (const panel of PANELS) {
        const response = await page.goto(panel.path);
        const heading = page.getByRole("heading", { level: 1 });
        if (allowed.includes(panel.path)) {
          expect(response?.status(), `${role} ${panel.path}`).toBe(200);
          await expect(heading).toHaveText(panel.title);
        } else {
          expect(response?.status(), `${role} ${panel.path}`).toBe(403);
          await expect(heading).toHaveText(FORBIDDEN);
        }
      }
    }
  });

  test("rol değişikliği yeniden giriş gerekmeden sunucuda etkili olur", async ({
    page,
  }) => {
    const email = await signUp(page);
    expect((await page.goto("/yonetim"))?.status()).toBe(403);
    await setRole(email, "admin");
    expect((await page.goto("/yonetim"))?.status()).toBe(200);
    await setRole(email, "advertiser");
    expect((await page.goto("/yonetim"))?.status()).toBe(403);
  });

  test("menü yalnız rolün açabileceği panelleri gösterir", async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 800 });
    await page.goto("/");
    await expect(
      mobileMenu(page).getByRole("link", { name: "İletişim" }),
    ).toBeVisible();
    for (const panel of PANELS) {
      await expect(
        mobileMenu(page).getByRole("link", { name: panel.label }),
      ).toHaveCount(0);
    }

    const email = await signUp(page);
    for (const role of ["advertiser", "admin"]) {
      await setRole(email, role);
      await page.reload();
      await expect(
        mobileMenu(page).getByRole("link", { name: "İletişim" }),
      ).toBeVisible();
      for (const panel of PANELS) {
        await expect(
          mobileMenu(page).getByRole("link", {
            name: panel.label,
            exact: true,
          }),
          `${role} ${panel.label}`,
        ).toHaveCount(ALLOWED[role]?.includes(panel.path) ? 1 : 0);
      }
    }
  });

  test("403 ve panel kabuğu 360px'e sığar, ciddi erişilebilirlik ihlali yok", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await signUp(page);
    for (const path of ["/yonetim", "/panel/reklam-veren"]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Çıkış yap" }),
      ).toBeVisible();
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
