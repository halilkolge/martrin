import { randomInt } from "node:crypto";

import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// Seed'deki rol test hesapları (docs/test-kullanicilari.md, #109).
const INFLUENCER = "test.influencer@martrin.example";
const ADVERTISER = "test.reklamveren@martrin.example";
const PASSWORD = "Martrin-Test-2026";
// playwright.config.ts sunucuyu yalnız YouTube açık, sahte istemciyle başlatır.
const CALLBACK = "http://localhost:3000/api/sosyal/youtube/donus";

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

test.describe("sosyal hesap doğrulama", () => {
  test("influencer yetki ekranına durum çereziyle gider; iptal ve sahte durum geri döner", async ({
    page,
  }) => {
    await signIn(page, INFLUENCER);
    await page.goto("/panel/satici/profil");
    const section = page.locator('[data-social="youtube"]');
    await expect(
      page.getByRole("heading", { name: "Hesap doğrulama" }),
    ).toBeVisible();
    await expect(section.getByRole("link")).toHaveText(
      "YouTube hesabını bağla",
    );
    // Kimlik bilgisi olmayan platformlar görünmez.
    await expect(page.locator('[data-social="instagram"]')).toHaveCount(0);

    const start = await page.request.get("/api/sosyal/youtube/baglan", {
      maxRedirects: 0,
    });
    expect(start.status()).toBe(307);
    const target = new URL(start.headers().location ?? "");
    expect(target.origin + target.pathname).toBe(
      "https://accounts.google.com/o/oauth2/v2/auth",
    );
    expect(target.searchParams.get("client_id")).toBe("e2e-istemci");
    expect(target.searchParams.get("redirect_uri")).toBe(CALLBACK);
    const state = target.searchParams.get("state") ?? "";
    expect(state.length).toBeGreaterThan(20);
    expect(start.headers()["set-cookie"]).toMatch(
      /martrin_sosyal_durum=youtube\..+HttpOnly/i,
    );

    // Sahte durum: hesap bağlanmaz, hata mesajı.
    await page.goto(`/api/sosyal/youtube/donus?state=sahte&code=kod`);
    await expect(page).toHaveURL(/\/panel\/satici\/profil\?sosyal=hata$/);
    await expect(
      page.getByText("Hesap bağlanamadı. Biraz sonra tekrar dene."),
    ).toBeVisible();

    // Doğru durum çerezi hata yanıtında silindi; yeniden başlatıp iptal ediyoruz.
    const again = await page.request.get("/api/sosyal/youtube/baglan", {
      maxRedirects: 0,
    });
    const freshState =
      new URL(again.headers().location ?? "").searchParams.get("state") ?? "";
    await page.goto(
      `/api/sosyal/youtube/donus?state=${freshState}&error=access_denied`,
    );
    await expect(page).toHaveURL(/\?sosyal=iptal$/);
    await expect(
      page.getByText("Bağlantı iptal edildi. İstersen yeniden dene."),
    ).toBeVisible();
  });

  test("girişsiz kullanıcı girişe, yetkisiz rol 403'e, kapalı platform 404'e düşer", async ({
    page,
  }) => {
    const anonymous = await page.request.get("/api/sosyal/youtube/baglan", {
      maxRedirects: 0,
    });
    expect(anonymous.status()).toBe(307);
    expect(anonymous.headers().location).toContain(
      "/giris?next=%2Fpanel%2Fsatici%2Fprofil",
    );
    expect(
      (await page.request.get("/api/sosyal/instagram/baglan")).status(),
    ).toBe(404);

    await signIn(page, ADVERTISER);
    expect(
      (
        await page.request.get("/api/sosyal/youtube/baglan", {
          maxRedirects: 0,
        })
      ).status(),
    ).toBe(403);
  });

  test("günlük güncelleme ucu yalnız doğru sırla çalışır", async ({
    request,
  }) => {
    expect((await request.get("/api/cron/sosyal-guncelle")).status()).toBe(401);
    expect(
      (
        await request.get("/api/cron/sosyal-guncelle", {
          headers: { Authorization: "Bearer yanlis" },
        })
      ).status(),
    ).toBe(401);
    const ok = await request.get("/api/cron/sosyal-guncelle", {
      headers: { Authorization: `Bearer ${process.env.E2E_CRON_SECRET}` },
    });
    expect(ok.status()).toBe(200);
    expect(await ok.json()).toEqual({
      synced: expect.any(Number),
      failed: expect.any(Number),
    });
  });

  test("profil sayfası 360px'e sığar, ciddi erişilebilirlik ihlali yok", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await signIn(page, INFLUENCER);
    await page.goto("/panel/satici/profil");
    await expect(
      page.getByRole("heading", { name: "Hesap doğrulama" }),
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
});
