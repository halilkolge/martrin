import "dotenv/config";

import { randomInt } from "node:crypto";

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
const INFLUENCER = "test.influencer@martrin.example";
const OWNER = "test.alansahibi@martrin.example";
const ADMIN = "test.yonetici@martrin.example";
const PASSWORD = "Martrin-Test-2026";
const HANDLE = "test.influencer";

// Testler aynı profili kullanır: sırayla.
test.describe.configure({ mode: "serial" });

async function removeProfile() {
  await sql`delete from influencer_profiles where user_id = (select id from users where email = ${INFLUENCER})`;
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

const status = (page: Page) => page.getByRole("main").getByRole("status");

async function signOut(page: Page) {
  await page.getByRole("button", { name: "Çıkış yap" }).click();
  // Çıkış bitmeden giriş sayfasına geçilirse istek yarıda kalır ve eski oturum sürer.
  await expect(
    page.getByRole("banner").getByRole("link", { name: "Giriş yap" }),
  ).toBeVisible();
}

test.describe("influencer profili ve paketleri", () => {
  test.beforeAll(removeProfile);

  test("profil oluşturur, paket ekler; herkese açık sayfa yalnız aktif paketi gösterir", async ({
    page,
  }) => {
    // Çok adımlı akış (birden çok giriş/çıkış): yük altında varsayılan 30 sn yetmiyor.
    test.setTimeout(90_000);
    await signIn(page, INFLUENCER);
    await page.goto("/panel/satici");
    await expect(page.getByText("Henüz profilin yok.")).toBeVisible();
    await page.getByRole("link", { name: "Profil oluştur" }).click();

    await page.getByLabel("Kullanıcı adı").fill(HANDLE);
    await page.getByLabel("Şehir").selectOption("İzmir");
    await page.getByLabel("Kategori").selectOption("Moda & Stil");
    await page.getByLabel("Cinsiyet").selectOption("female");
    await page.getByLabel("Biyografi").fill("E2E test biyografisi.");
    await page.getByLabel("Reels", { exact: true }).check();
    await page.getByLabel("Instagram", { exact: true }).check();
    await page
      .getByLabel("Bağlantı · Instagram")
      .fill("http://instagram.com/x");
    await page.getByLabel("Takipçi · Instagram").fill("12.000");
    await page.getByRole("button", { name: "Kaydet" }).click();
    await expect(
      page.getByText(
        "Bağlantı https:// ile başlamalı ve Instagram adresi olmalı.",
      ),
    ).toBeVisible();

    await page
      .getByLabel("Bağlantı · Instagram")
      .fill("https://instagram.com/test.influencer");
    await page.getByRole("button", { name: "Kaydet" }).click();
    await expect(status(page)).toHaveText("Profil kaydedildi.");

    await page.goto("/panel/satici");
    await page.getByRole("link", { name: "+ Yeni paket" }).click();
    await page.getByLabel("Başlık").fill("E2E Reels");
    await page.getByLabel("İçerik").fill("Ürünle bir Reels videosu.");
    await page.getByLabel("Fiyat (₺)").fill("12.500");
    await page.getByLabel("Teslim süresi (gün)").fill("4");
    await page.getByRole("button", { name: "Kaydet" }).click();
    await expect(page).toHaveURL(/\/panel\/satici\/paketler\/[0-9a-f-]{36}/);
    await expect(status(page)).toHaveText("Paket kaydedildi.");
    const editUrl = page.url().split("?")[0] ?? "";

    // Onaydan önce vitrinde yok (#124).
    await page.goto("/panel/satici");
    await expect(page.getByText("Onay bekliyor")).toBeVisible();
    expect((await page.goto(`/influencer/${HANDLE}`))?.status()).toBe(404);

    await signOut(page);
    await signIn(page, ADMIN);
    await page.goto("/yonetim");
    const item = page
      .locator("article")
      .filter({ hasText: `Yeni influencer: @${HANDLE}` });
    await item.getByRole("button", { name: "Onayla" }).click();
    await expect(page.getByText("Onaylandı.")).toBeVisible();
    await signOut(page);
    await signIn(page, INFLUENCER);

    await page.goto(`/influencer/${HANDLE}`);
    const main = page.getByRole("main").first();
    await expect(main).toContainText("E2E test biyografisi.");
    await expect(main).toContainText("E2E Reels");

    await page.goto(editUrl);
    await page.getByLabel("Aktif (profilinde görünsün)").uncheck();
    await page.getByRole("button", { name: "Kaydet" }).click();
    await expect(status(page)).toHaveText("Paket kaydedildi.");
    await page.goto(`/influencer/${HANDLE}`);
    await expect(page.getByRole("main").first()).not.toContainText("E2E Reels");
  });

  test("başkasının paketi 404; alan sahibi Profilim bölümünü görmez", async ({
    page,
  }) => {
    const [other] = await sql<{ id: string }[]>`
      select p.id from packages p join influencer_profiles ip on ip.id = p.profile_id
      where ip.handle = 'elifmutfakta' limit 1`;
    await signIn(page, INFLUENCER);
    const response = await page.goto(`/panel/satici/paketler/${other?.id}`);
    expect(response?.status()).toBe(404);

    await page.getByRole("button", { name: "Çıkış yap" }).click();
    // Çıkış bitmeden giriş sayfasına geçilirse istek yarıda kalır ve eski oturum sürer.
    await expect(
      page.getByRole("banner").getByRole("link", { name: "Giriş yap" }),
    ).toBeVisible();
    await signIn(page, OWNER);
    await page.goto("/panel/satici");
    await expect(
      page.getByRole("heading", { name: "İlanlarım" }),
    ).toBeVisible();
    await expect(page.getByRole("heading", { name: "Profilim" })).toHaveCount(
      0,
    );
  });

  test("profil ve paket formu 360px'e sığar, ciddi erişilebilirlik ihlali yok", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await signIn(page, INFLUENCER);
    for (const path of [
      "/panel/satici/profil",
      "/panel/satici/paketler/yeni",
    ]) {
      await page.goto(path);
      await expect(page.getByRole("button", { name: "Kaydet" })).toBeVisible();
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
    await removeProfile();
  });
});
