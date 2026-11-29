import AxeBuilder from "@axe-core/playwright";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";

// Varsayılan oturumdaki onay çerezini kaldır: ilk ziyaret gibi başla.
test.use({ storageState: { cookies: [], origins: [] } });

const BANNER = "Çerez bildirimi";

async function consent(context: BrowserContext) {
  const cookie = (await context.cookies()).find(
    (item) => item.name === "martrin_cerez",
  );
  return cookie
    ? (JSON.parse(decodeURIComponent(cookie.value)) as {
        analitik: boolean;
        pazarlama: boolean;
      })
    : null;
}

function banner(page: Page) {
  return page.getByRole("region", { name: BANNER });
}

test.describe("çerez onayı", () => {
  test("ilk ziyarette band çıkar; yalnızca zorunlu seçilince kapanır ve hatırlanır", async ({
    page,
    context,
  }) => {
    await page.goto("/");
    await expect(banner(page)).toBeVisible();
    await banner(page)
      .getByRole("button", { name: "Yalnızca zorunlu" })
      .click();
    await expect(banner(page)).toHaveCount(0);
    expect(await consent(context)).toMatchObject({
      analitik: false,
      pazarlama: false,
    });
    await page.reload();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(banner(page)).toHaveCount(0);
  });

  test("tümünü kabul et iki tercihi de açar", async ({ page, context }) => {
    await page.goto("/");
    await banner(page).getByRole("button", { name: "Tümünü kabul et" }).click();
    await expect(banner(page)).toHaveCount(0);
    expect(await consent(context)).toMatchObject({
      analitik: true,
      pazarlama: true,
    });
  });

  test("tercih sayfasında analitik açılır, kaydedilir ve hatırlanır", async ({
    page,
    context,
  }) => {
    await page.goto("/");
    await banner(page).getByRole("link", { name: "Tercihleri yönet" }).click();
    await expect(page).toHaveURL(/\/cerez-tercihleri$/);
    const required = page.getByRole("switch", { name: "Zorunlu çerezler" });
    await expect(required).toBeDisabled();
    await expect(required).toHaveAttribute("aria-checked", "true");
    const analytics = page.getByRole("switch", { name: "Analitik çerezler" });
    await expect(analytics).toHaveAttribute("aria-checked", "false");
    await analytics.click();
    await page.getByRole("button", { name: "Tercihleri kaydet" }).click();
    await expect(page.getByRole("main").getByRole("status")).toHaveText(
      "Tercihlerin kaydedildi. Analitik açık, pazarlama kapalı. İstediğin zaman buradan değiştirebilirsin.",
    );
    expect(await consent(context)).toMatchObject({
      analitik: true,
      pazarlama: false,
    });
    await expect(banner(page)).toHaveCount(0);
    await page.reload();
    await expect(
      page.getByRole("switch", { name: "Analitik çerezler" }),
    ).toHaveAttribute("aria-checked", "true");
  });

  test("bozuk onay çerezinde band yeniden çıkar", async ({ page, context }) => {
    await context.addCookies([
      { name: "martrin_cerez", value: "bozuk", domain: "localhost", path: "/" },
    ]);
    await page.goto("/");
    await expect(banner(page)).toBeVisible();
  });

  test("band ve tercih sayfası 360px'e sığar, ciddi erişilebilirlik ihlali yok, band klavyeyle kapanır", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    for (const path of ["/", "/cerez-tercihleri"]) {
      await page.goto(path);
      await expect(banner(page)).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        path,
      ).toBeLessThanOrEqual(360);
      // Ana sayfada yalnız band denetlenir: sayfanın 360px'teki kendi ihlali bu işin dışında (PR'da not).
      const axe = new AxeBuilder({ page });
      if (path === "/") axe.include('[aria-label="Çerez bildirimi"]');
      const results = await axe.analyze();
      expect(
        results.violations.filter(
          (violation) =>
            violation.impact === "serious" || violation.impact === "critical",
        ),
        path,
      ).toEqual([]);
    }
    const onlyRequired = banner(page).getByRole("button", {
      name: "Yalnızca zorunlu",
    });
    await onlyRequired.focus();
    await page.keyboard.press("Enter");
    await expect(banner(page)).toHaveCount(0);
  });
});
