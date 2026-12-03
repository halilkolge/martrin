import "dotenv/config";

import { randomInt, randomUUID } from "node:crypto";

import { expect, test, type Page } from "@playwright/test";
import postgres from "postgres";

const sql = postgres(
  process.env.DATABASE_URL ??
    "postgres://martrin:martrin@localhost:5432/martrin",
  { max: 1, idle_timeout: 5 },
);
const tag = randomUUID().slice(0, 8);
const EMAIL = `kanit.${tag}@ornek.test`;
const HANDLE = `kanit.${tag}`;
const PASSWORD = "Kanit-Testi-2026";
// 1×1 piksel PNG.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

async function freshIp(page: Page) {
  await page.setExtraHTTPHeaders({
    "x-forwarded-for": `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`,
  });
}

async function signIn(page: Page, email: string, password: string) {
  await freshIp(page);
  await page.goto("/giris");
  await page.getByLabel("E-posta").fill(email);
  await page.getByLabel("Şifre").fill(password);
  await page.getByRole("button", { name: "Giriş yap" }).click();
  await expect(page.getByRole("button", { name: "Çıkış yap" })).toBeVisible({
    timeout: 15_000,
  });
}

// Takipçi kanıtı (#138): influencer yükler, yönetici kuyrukta görür, başkası göremez.
test("influencer ekran görüntüsü yükler; yalnız kendisi ve yönetici açabilir", async ({
  page,
  browser,
}) => {
  test.setTimeout(90_000);
  await freshIp(page);
  await page.goto("/kayit");
  await page.getByRole("radio", { name: "Influencer'ım" }).check();
  await page.getByLabel("Ad soyad ya da marka adı").fill("Kanıt Deneme");
  await page.getByLabel("E-posta").fill(EMAIL);
  await page.getByLabel("Şifre").fill(PASSWORD);
  await page.getByRole("button", { name: "Hesap aç" }).click();
  await expect(page).toHaveURL(/\/panel\/satici\/profil$/, {
    timeout: 15_000,
  });

  await page.getByLabel("Kullanıcı adı").fill(HANDLE);
  await page.getByLabel("Şehir").selectOption("İzmir");
  await page.getByLabel("Kategori").selectOption("Teknoloji");
  await page.getByLabel("Cinsiyet").selectOption("female");
  await page.getByLabel("Biyografi").fill("Kanıt testi.");
  await page.getByLabel("Instagram", { exact: true }).check();
  await page
    .getByLabel("Bağlantı · Instagram")
    .fill(`https://instagram.com/${HANDLE}`);
  await page.getByLabel("Takipçi · Instagram").fill("12.000");
  await page.getByRole("button", { name: "Kaydet" }).click();
  await expect(page.getByRole("main").getByRole("status")).toHaveText(
    "Profil kaydedildi.",
  );

  const section = page
    .getByRole("heading", { name: "Takipçi kanıtı" })
    .locator("xpath=..")
    .locator("xpath=..");
  await section.getByLabel("Ekran görüntüsü").setInputFiles({
    name: "takipci.png",
    mimeType: "image/png",
    buffer: PNG,
  });
  await section.getByRole("button", { name: "Yükle" }).click();
  await expect(section.getByText("Ekran görüntüsü yüklendi.")).toBeVisible();
  const link = section.getByRole("link", {
    name: "Instagram ekran görüntüsü",
  });
  const href = (await link.getAttribute("href")) ?? "";
  const own = await page.request.get(href);
  expect(own.status()).toBe(200);
  expect(own.headers()["content-type"]).toBe("image/png");
  expect(own.headers()["cache-control"]).toContain("no-store");

  // Başka bir kullanıcı (yönetici olmayan) ve girişsiz ziyaretçi açamaz.
  const stranger = await browser.newContext();
  expect(
    (await stranger.request.get(`http://localhost:3000${href}`)).status(),
  ).toBe(404);
  const ownerPage = await stranger.newPage();
  await signIn(
    ownerPage,
    "test.alansahibi@martrin.example",
    "Martrin-Test-2026",
  );
  expect((await ownerPage.request.get(href)).status()).toBe(404);
  await stranger.close();

  const adminContext = await browser.newContext();
  const admin = await adminContext.newPage();
  await signIn(admin, "test.yonetici@martrin.example", "Martrin-Test-2026");
  await admin.goto("/yonetim");
  const item = admin
    .locator("article")
    .filter({ hasText: `Yeni influencer: @${HANDLE}` });
  await expect(
    item.getByRole("link", { name: "Instagram ekran görüntüsü" }),
  ).toHaveAttribute("href", href);
  expect((await admin.request.get(href)).status()).toBe(200);
  await adminContext.close();
});

test.afterAll(async () => {
  await sql`delete from users where email = ${EMAIL}`;
});
