import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";

// exFAT gibi macOS'un AppleDouble (._*) dosyaları ürettiği disklerde
// Turbopack kalıcı önbelleği bozuluyor. Önbellek yalnızca hız içindir.
// Bu yüzden önbellek ayarları yalnızca MARTRIN_DISABLE_TURBO_CACHE=1 iken uygulanır.
const disableTurboCache = process.env.MARTRIN_DISABLE_TURBO_CACHE === "1";

const nextConfig: NextConfig = {
  experimental: {
    // forbidden() ile gerçek 403 için (#11, proje sahibi kararı); Next 16'da hâlâ deneysel.
    authInterrupts: true,
    ...(disableTurboCache
      ? {
          turbopackFileSystemCacheForBuild: false,
          turbopackFileSystemCacheForDev: false,
        }
      : {}),
  },
  // Next PWA rehberi: service worker hiç önbelleğe alınmasın ve yalnız kendi kökeninden script yüklesin.
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          {
            key: "Content-Type",
            value: "application/javascript; charset=utf-8",
          },
          {
            key: "Cache-Control",
            value: "no-cache, no-store, must-revalidate",
          },
          {
            key: "Content-Security-Policy",
            value: "default-src 'self'; script-src 'self'",
          },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default withSentryConfig(nextConfig, {
  silent: !process.env.CI,
  telemetry: false,
});
