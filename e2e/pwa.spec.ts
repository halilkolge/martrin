import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function waitForController(page: Page) {
  await page.goto("/");
  const scope = await page.evaluate(
    async () => (await navigator.serviceWorker.ready).scope,
  );
  await page.reload();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  return scope;
}

test.describe("PWA", () => {
  test("manifest ve ikonları yayında", async ({ request }) => {
    const response = await request.get("/manifest.webmanifest");
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain(
      "application/manifest+json",
    );
    const manifest = (await response.json()) as {
      name: string;
      icons: { src: string }[];
    };
    expect(manifest.name).toBe("Martrin");

    for (const icon of manifest.icons) {
      const iconResponse = await request.get(icon.src);
      expect(iconResponse.status()).toBe(200);
      expect(iconResponse.headers()["content-type"]).toBe("image/png");
    }
  });

  test("service worker önbelleğe alınmayacak başlıklarla sunulur", async ({
    request,
  }) => {
    const response = await request.get("/sw.js");
    expect(response.status()).toBe(200);
    expect(response.headers()["cache-control"]).toBe(
      "no-cache, no-store, must-revalidate",
    );
    expect(response.headers()["content-type"]).toMatch(
      /^application\/javascript/,
    );
  });

  test("manifest bağlantısı var ve service worker sayfayı kontrol eder", async ({
    page,
    baseURL,
  }) => {
    const scope = await waitForController(page);
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute(
      "href",
      "/manifest.webmanifest",
    );
    expect(scope).toBe(`${baseURL}/`);
  });

  test("çevrimdışıyken çevrimdışı sayfası gelir, sayfalar önbelleğe girmez", async ({
    page,
    context,
  }) => {
    await waitForController(page);
    await context.setOffline(true);
    await page.goto("/alanlar");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "İnternet bağlantın yok",
    );

    const paths = await page.evaluate(async () => {
      const cache = await caches.open("martrin-v1");
      return (await cache.keys()).map(
        (request) => new URL(request.url).pathname,
      );
    });
    expect(paths).toContain("/cevrimdisi");
    for (const path of paths) {
      expect(
        path === "/cevrimdisi" || path.startsWith("/_next/static/"),
        path,
      ).toBe(true);
    }
    await context.setOffline(false);
  });

  test("çevrimdışı sayfası 360px'e sığar ve ciddi erişilebilirlik ihlali yok", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto("/cevrimdisi");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "İnternet bağlantın yok",
    );

    const scrollWidth = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    expect(scrollWidth).toBeLessThanOrEqual(360);

    const results = await new AxeBuilder({ page }).analyze();
    expect(
      results.violations.filter(
        (violation) =>
          violation.impact === "serious" || violation.impact === "critical",
      ),
    ).toEqual([]);
  });
});
