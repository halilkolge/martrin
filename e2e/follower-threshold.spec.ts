import "dotenv/config";

import { randomInt, randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";
import postgres from "postgres";

const sql = postgres(
  process.env.DATABASE_URL ??
    "postgres://martrin:martrin@localhost:5432/martrin",
  { max: 1, idle_timeout: 5 },
);
const tag = randomUUID().slice(0, 8);
const EMAIL = `esik.${tag}@ornek.test`;
const HANDLE = `esik.${tag}`;

// Takipçi eşiği (#13): toplam takipçi yönetim ayarının altındaysa profil onaya gitmez.
test("eşik altı profil kaydedilir ama onaya gönderilmez; eşik aşılınca onaya düşer", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.setExtraHTTPHeaders({
    "x-forwarded-for": `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`,
  });
  await page.goto("/kayit");
  await page.getByRole("radio", { name: "Influencer'ım" }).check();
  await page.getByLabel("Ad soyad ya da marka adı").fill("Eşik Deneme");
  await page.getByLabel("E-posta").fill(EMAIL);
  await page.getByLabel("Şifre").fill("Esik-Testi-2026");
  await page.getByRole("button", { name: "Hesap aç" }).click();
  await expect(page).toHaveURL(/\/panel\/satici\/profil$/, {
    timeout: 15_000,
  });

  await page.getByLabel("Kullanıcı adı").fill(HANDLE);
  await page.getByLabel("Şehir").selectOption("İzmir");
  await page.getByLabel("Kategori").selectOption("Teknoloji");
  await page.getByLabel("Cinsiyet").selectOption("female");
  await page.getByLabel("Biyografi").fill("Eşik testi.");
  await page.getByLabel("Instagram", { exact: true }).check();
  await page
    .getByLabel("Bağlantı · Instagram")
    .fill(`https://instagram.com/${HANDLE}`);
  await page.getByLabel("Takipçi · Instagram").fill("1.200");
  await page.getByRole("button", { name: "Kaydet" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "henüz onaya gönderilmedi",
  );

  await page.goto("/panel/satici");
  await expect(page.getByText("Takipçi eşiği bekleniyor")).toBeVisible();
  await expect(page.getByText("Toplam takipçin 1.200.")).toBeVisible();

  await page.goto("/panel/satici/profil");
  await page.getByLabel("Takipçi · Instagram").fill("12.000");
  await page.getByRole("button", { name: "Kaydet" }).click();
  await expect(page.getByRole("main").getByRole("status")).toHaveText(
    "Profil kaydedildi.",
  );
  await page.goto("/panel/satici");
  await expect(page.getByText("Onay bekliyor")).toBeVisible();
});

test.afterAll(async () => {
  await sql`delete from users where email = ${EMAIL}`;
});
