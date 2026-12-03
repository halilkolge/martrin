import "dotenv/config";

import { randomInt, randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";
import postgres from "postgres";

const sql = postgres(
  process.env.DATABASE_URL ??
    "postgres://martrin:martrin@localhost:5432/martrin",
  { max: 1, idle_timeout: 5 },
);
const PASSWORD = "Bagli-Hesap-2026";
const tag = randomUUID().slice(0, 8);
const EMAIL = `bagli.${tag}@ornek.test`;
const HANDLE = `kanal.${tag}`;

// Bağlı hesap (#132): kullanıcı adı ve takipçi API'den gelir, profil onay beklemeden yayına çıkar.
test("bağlı hesabı olan influencer'ın profili otomatik dolar ve onaylanır", async ({
  page,
}) => {
  await page.setExtraHTTPHeaders({
    "x-forwarded-for": `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`,
  });
  await page.goto("/kayit");
  await page.getByRole("radio", { name: "Influencer'ım" }).check();
  await page.getByLabel("Ad soyad ya da marka adı").fill("Bağlı Hesap");
  await page.getByLabel("E-posta").fill(EMAIL);
  await page.getByLabel("Şifre").fill(PASSWORD);
  await page.getByRole("button", { name: "Hesap aç" }).click();
  // /panel sunucuda bir kez daha yönlendirir; yük altında 5 sn yetmeyebiliyor.
  await expect(page).toHaveURL(/\/panel\/satici\/profil$/, {
    timeout: 15_000,
  });

  // OAuth dönüşünü taklit eder: bağlantı kaydı (anahtar alanları bu testte okunmaz).
  await sql`
    insert into social_connections
      (user_id, platform, external_id, username, access_token, followers, synced_at)
    select id, 'youtube', ${`UC-${tag}`}, ${`@${HANDLE}`}, 'v1:test', 7000, now()
    from users where email = ${EMAIL}`;
  await page.reload();

  await expect(page.getByLabel("Kullanıcı adı")).toHaveValue(HANDLE);
  const row = page.locator('[data-verified-platform="youtube"]');
  await expect(row).toContainText(
    `API ile doğrulandı · @${HANDLE} · 7.000 takipçi`,
  );
  await expect(page.getByLabel("Bağlantı · YouTube")).toHaveCount(0);

  await page.getByLabel("Şehir").selectOption("İzmir");
  await page.getByLabel("Kategori").selectOption("Teknoloji");
  await page.getByLabel("Cinsiyet").selectOption("male");
  await page.getByLabel("Biyografi").fill("Bağlı hesap testi.");
  await page.getByRole("button", { name: "Kaydet" }).click();
  await expect(page.getByRole("main").getByRole("status")).toHaveText(
    "Profil kaydedildi.",
  );

  await page.goto("/panel/satici");
  await expect(page.getByText("Yayında")).toBeVisible();
  await page.goto(`/influencer/${HANDLE}`);
  // Onaylı profil vitrinde, doğrulanmış rozetiyle.
  await expect(page.getByRole("main").first()).toContainText(
    "İstatistikler kontrol edildi",
  );
});

test.afterAll(async () => {
  await sql`delete from users where email = ${EMAIL}`;
});
