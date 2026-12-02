import { defineConfig, devices } from "@playwright/test";

// Herkese açık listeleri (alan, influencer) geçici olarak değiştiren testler.
const PUBLIC_WRITE_SPECS = [
  "**/space-prices.spec.ts",
  "**/influencer-profile.spec.ts",
  "**/space-create.spec.ts",
  "**/space-queue.spec.ts",
  "**/availability.spec.ts",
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
    url: "http://localhost:3000",
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
