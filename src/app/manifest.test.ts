import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import manifest from "./manifest";

// PNG imzası (8 bayt) + IHDR uzunluk ve tipi (8 bayt) sonrası genişlik ve yükseklik gelir.
function pngSize(path: string) {
  const bytes = readFileSync(path);
  expect(bytes.subarray(12, 16).toString("ascii")).toBe("IHDR");
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

describe("manifest", () => {
  it("sözleşmedeki manifest nesnesini döndürür", () => {
    expect(manifest()).toEqual({
      name: "Martrin",
      short_name: "Martrin",
      description: "Influencer'dan billboarda, 81 ilde tek sepet.",
      lang: "tr",
      start_url: "/",
      scope: "/",
      display: "standalone",
      background_color: "#F4F4EF",
      theme_color: "#151515",
      icons: [
        {
          src: "/icons/icon-192.png",
          sizes: "192x192",
          type: "image/png",
          purpose: "any",
        },
        {
          src: "/icons/icon-512.png",
          sizes: "512x512",
          type: "image/png",
          purpose: "any",
        },
      ],
    });
  });

  it.each([
    ["public/icons/icon-192.png", 192],
    ["public/icons/icon-512.png", 512],
    ["src/app/apple-icon.png", 180],
  ])("%s %i piksel karedir", (path, size) => {
    expect(pngSize(path)).toEqual({ width: size, height: size });
  });

  it("PNG olmayan dosyayı reddeder", () => {
    expect(() => pngSize("src/app/icon.svg")).toThrow();
  });
});
