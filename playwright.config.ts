import { randomBytes } from "node:crypto";

import { defineConfig, devices } from "@playwright/test";

// Çalıştırıcı ve işçiler aynı değeri görsün diye ortama yazılır.
process.env.E2E_CRON_SECRET ??= randomBytes(24).toString("base64url");
const E2E_CRON_SECRET = process.env.E2E_CRON_SECRET;
const E2E_TOKEN_KEY = randomBytes(32).toString("base64");
const E2E_PAYOUT_KEY = randomBytes(32).toString("base64");

// Herkese açık listeleri (alan, influencer) geçici olarak değiştiren testler.
const PUBLIC_WRITE_SPECS = [
  "**/space-prices.spec.ts",
  "**/influencer-profile.spec.ts",
  "**/space-create.spec.ts",
  "**/space-queue.spec.ts",
  "**/availability.spec.ts",
  "**/social-auto-verify.spec.ts",
];

export default defineConfig({
  testDir: "./e2e",
  testIgnore: "**/._*",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: "list",
  use: {
    baseURL: "http://localhost:3000",
    // Testler çerez bandı kapalıyken başlar (yalnız zorunlu); band testleri bunu temiz oturumla ezer.
    storageState: {
      cookies: [
        {
          name: "martrin_cerez",
          value: encodeURIComponent(
            JSON.stringify({
              v: 1,
              analitik: false,
              pazarlama: false,
              at: "2026-11-29T00:00:00.000Z",
            }),
          ),
          domain: "localhost",
          path: "/",
          expires: -1,
          httpOnly: false,
          secure: false,
          sameSite: "Lax",
        },
      ],
      origins: [],
    },
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      testIgnore: PUBLIC_WRITE_SPECS,
      use: { ...devices["Desktop Chrome"] },
    },
    {
      // Herkese açık alan listesini geçici olarak değiştiren testler; sayım yapan testlerle yarışmasın diye en sonda.
      name: "chromium-public-writes",
      testMatch: PUBLIC_WRITE_SPECS,
      dependencies: ["chromium"],
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: "pnpm build && pnpm start",
    // Sosyal doğrulama (#21) yalnız YouTube açık, sahte istemciyle: gerçek platforma istek gitmez.
    // Şifreleme anahtarı ve cron sırrı her koşuda rastgele; testler process.env'den okur.
    env: {
      ...(process.env as Record<string, string>),
      YOUTUBE_CLIENT_ID: "e2e-istemci",
      YOUTUBE_CLIENT_SECRET: "e2e-istemci-sirri",
      SOCIAL_TOKEN_KEY: process.env.SOCIAL_TOKEN_KEY ?? E2E_TOKEN_KEY,
      CRON_SECRET: E2E_CRON_SECRET,
      // Ödeme bilgileri (#141) testte açık; anahtar rastgele.
      PAYOUT_DATA_KEY: process.env.PAYOUT_DATA_KEY ?? E2E_PAYOUT_KEY,
    },
    url: "http://localhost:3000",
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
