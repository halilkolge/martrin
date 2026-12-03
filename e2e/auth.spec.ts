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
const PASSWORD = "Ilk-Sifre-2026";
const NEW_PASSWORD = "Yeni-Sifre-2026";
const INVALID =
  "E-posta ya da şifre yanlış. Tekrar dene ya da şifreni sıfırla.";
const createdEmails: string[] = [];

// Her teste ayrı istemci IP'si: paralel testler aynı hız sınırı kovasını tüketmesin.
async function useOwnIp(page: Page) {
  await page.setExtraHTTPHeaders({
    "x-forwarded-for": `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`,
  });
}

function newEmail() {
  const email = `e2e.${randomUUID()}@ornek.test`;
  createdEmails.push(email);
  return email;
}

async function signUp(page: Page, email: string, next?: string) {
  await page.goto(next ? `/kayit?next=${encodeURIComponent(next)}` : "/kayit");
  await page.getByLabel("Ad soyad ya da marka adı").fill("Deneme Marka");
  await page.getByLabel("E-posta").fill(email);
  await page.getByLabel("Şifre").fill(PASSWORD);
  await page.getByRole("button", { name: "Hesap aç" }).click();
}

async function signIn(
  page: Page,
  email: string,
  password: string,
  next?: string,
) {
  await page.goto(next ? `/giris?next=${encodeURIComponent(next)}` : "/giris");
  await page.getByLabel("E-posta").fill(email);
  await page.getByLabel("Şifre").fill(password);
  await page.getByRole("button", { name: "Giriş yap" }).click();
}

async function signOut(page: Page) {
  await page.getByRole("button", { name: "Çıkış yap" }).click();
  await expect(page.getByRole("link", { name: "Giriş yap" })).toBeVisible();
}

test.describe("kayıt ve giriş", () => {
  test.beforeEach(async ({ page }) => useOwnIp(page));

  test("kayıt, çıkış ve next ile giriş akışı; oturum çerezi güvenli", async ({
    page,
    context,
  }) => {
    const email = newEmail();
    await signUp(page, email);
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByText("DM", { exact: true })).toBeVisible();

    await signOut(page);
    await signIn(page, email, PASSWORD, "/alanlar");
    await expect(page).toHaveURL(/\/alanlar$/);
    await expect(page.getByRole("button", { name: "Çıkış yap" })).toBeVisible();

    const session = (await context.cookies()).find((cookie) =>
      cookie.name.endsWith("session_token"),
    );
    expect(session).toMatchObject({
      httpOnly: true,
      sameSite: "Lax",
      path: "/",
    });
  });

  test("yanlış şifre ve kayıtsız e-posta aynı mesajı verir; kayıtlı e-postayla yeniden kayıt reddedilir", async ({
    page,
  }) => {
    const email = newEmail();
    await signUp(page, email);
    await signOut(page);

    await signIn(page, email, "yanlis-sifre-123");
    await expect(page.getByRole("main").getByRole("alert")).toHaveText(INVALID);
    await signIn(
      page,
      `kayitsiz.${randomUUID()}@ornek.test`,
      "yanlis-sifre-123",
    );
    await expect(page.getByRole("main").getByRole("alert")).toHaveText(INVALID);

    await signUp(page, email);
    await expect(page.getByRole("main").getByRole("alert")).toHaveText(
      "Bu e-postayla bir hesap zaten var. Giriş yap ya da şifreni sıfırla.",
    );
  });

  test("altıncı hatalı denemede hız sınırı mesajı çıkar", async ({ page }) => {
    const email = `kayitsiz.${randomUUID()}@ornek.test`;
    for (let attempt = 1; attempt <= 5; attempt += 1) {
      await signIn(page, email, "yanlis-sifre-123");
      await expect(page.getByRole("main").getByRole("alert")).toHaveText(
        INVALID,
      );
    }
    const response = page.waitForResponse("**/api/auth/sign-in/email");
    await signIn(page, email, "yanlis-sifre-123");
    expect((await response).status()).toBe(429);
    await expect(page.getByRole("main").getByRole("alert")).toHaveText(
      "Çok fazla deneme yaptın. Bir dakika sonra tekrar dene.",
    );
  });

  for (const [label, role, landing] of [
    ["Influencer'ım", "influencer", /\/panel\/satici\/profil$/],
    ["Reklam alanım var (billboard, ekran)", "space_owner", /\/panel\/satici$/],
  ] as const) {
    test(`kayıtta "${label}" seçen ${role} olur ve satıcı paneline gider (#125)`, async ({
      page,
    }) => {
      const email = newEmail();
      await page.goto("/kayit");
      await expect(
        page.getByRole("radio", { name: "Reklam vermek istiyorum" }),
      ).toBeChecked();
      await page.getByRole("radio", { name: label }).check();
      await page.getByLabel("Ad soyad ya da marka adı").fill("Deneme Satıcı");
      await page.getByLabel("E-posta").fill(email);
      await page.getByLabel("Şifre").fill(PASSWORD);
      await page.getByRole("button", { name: "Hesap aç" }).click();
      // Profili olmayan influencer önce profil sayfasına düşer.
      await expect(page).toHaveURL(landing, { timeout: 15_000 });
      await expect(
        page.getByRole("navigation", { name: "Panel menüsü" }),
      ).toBeVisible();
      const [row] = await sql<{ role: string }[]>`
        select role from users where email = ${email}`;
      expect(row?.role).toBe(role);
    });
  }

  test("dış adrese yönlendirme yapılmaz", async ({ page, baseURL }) => {
    const email = newEmail();
    await signUp(page, email);
    await signOut(page);
    await signIn(page, email, PASSWORD, "https://evil.example");
    await expect(page).toHaveURL(`${baseURL}/`);
  });

  test("şifre sıfırlama: yeni şifre çalışır, eski ve tekrar kullanılan bağlantı çalışmaz", async ({
    page,
  }) => {
    const email = newEmail();
    await signUp(page, email);
    await signOut(page);

    await page.goto("/sifremi-unuttum");
    await page.getByLabel("E-posta").fill(email);
    await page
      .getByRole("button", { name: "Sıfırlama bağlantısı gönder" })
      .click();
    await expect(page.getByRole("main").getByRole("status")).toHaveText(
      "Bu e-postayla bir hesap varsa sıfırlama bağlantısı gönderdik. Gelen kutunu kontrol et.",
    );

    const [row] = await sql<{ identifier: string }[]>`
      select v.identifier from verifications v
      join users u on u.id::text = v.value
      where u.email = ${email} and v.identifier like 'reset-password:%'`;
    const token = row?.identifier.replace("reset-password:", "");
    expect(token).toBeTruthy();

    await page.goto(
      `/api/auth/reset-password/${token}?callbackURL=/sifre-sifirla`,
    );
    await expect(page).toHaveURL(/\/sifre-sifirla\?token=/);
    await page.getByLabel("Yeni şifre").fill(NEW_PASSWORD);
    await page.getByRole("button", { name: "Şifreyi değiştir" }).click();
    await expect(page.getByRole("main").getByRole("status")).toHaveText(
      "Şifren değişti. Yeni şifrenle giriş yap.",
    );

    await signIn(page, email, PASSWORD);
    await expect(page.getByRole("main").getByRole("alert")).toHaveText(INVALID);
    await signIn(page, email, NEW_PASSWORD);
    await expect(page.getByRole("button", { name: "Çıkış yap" })).toBeVisible();

    const expired =
      "Bu bağlantının süresi dolmuş. Yeni bir sıfırlama bağlantısı iste.";
    await page.goto(`/sifre-sifirla?token=${token}`);
    await page.getByLabel("Yeni şifre").fill("Ucuncu-Sifre-2026");
    await page.getByRole("button", { name: "Şifreyi değiştir" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toHaveText(expired);

    await page.goto(
      "/api/auth/reset-password/sahte-token?callbackURL=/sifre-sifirla",
    );
    await expect(page.getByRole("main").getByRole("alert")).toHaveText(expired);
  });

  for (const path of [
    "/giris",
    "/kayit",
    "/sifremi-unuttum",
    "/sifre-sifirla",
  ]) {
    test(`${path} 360px'e sığar ve ciddi erişilebilirlik ihlali yok`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 360, height: 800 });
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      // Oturum okunup header son hâlini alınca ölç.
      await expect(
        page.getByRole("banner").getByRole("link", { name: "Giriş yap" }),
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
  }

  test("giriş yapılmış header 360px'te taşmaz ve tek satırdır", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await signUp(page, newEmail());
    await expect(page).toHaveURL(/\/$/);
    // Header'ı ana sayfanın hareketli içeriğinden bağımsız ölçmek için sade bir sayfa.
    await page.goto("/cevrimdisi");
    const signOutButton = page.getByRole("button", { name: "Çıkış yap" });
    await expect(signOutButton).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(360);
    // Metin iki satıra bölünürse düğme 44px'ten yüksek olur.
    expect((await signOutButton.boundingBox())?.height).toBeLessThanOrEqual(44);
  });

  test.afterAll(async () => {
    if (createdEmails.length)
      await sql`delete from users where email in ${sql(createdEmails)}`;
  });
});
