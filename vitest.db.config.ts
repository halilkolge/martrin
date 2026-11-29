import { configDefaults, defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    // Test dosyaları aynı veritabanını paylaşır; biri seed kaydını geçici değiştirince paralel dosya bunu görmesin (#97).
    fileParallelism: false,
    include: ["src/db/__tests__/*.db.test.ts", "src/server/**/*.db.test.ts"],
    exclude: [...configDefaults.exclude, "**/._*"],
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
