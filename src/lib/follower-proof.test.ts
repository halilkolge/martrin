import { describe, expect, it } from "vitest";

import { checkProof, detectImage, MAX_PROOF_BYTES } from "./follower-proof";

const png = Uint8Array.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1,
]);
const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 1]);

describe("takipçi kanıtı dosyası (#138)", () => {
  it("PNG ve JPEG'i ilk baytlarından tanır", () => {
    expect(detectImage(png)).toBe("image/png");
    expect(detectImage(jpeg)).toBe("image/jpeg");
    expect(detectImage(new TextEncoder().encode("<svg onload=x>"))).toBeNull();
    expect(detectImage(Uint8Array.from([0x89, 0x50]))).toBeNull();
  });

  it("boş, büyük ve tanınmayan dosyayı reddeder", () => {
    expect(checkProof(png)).toEqual({ ok: true, contentType: "image/png" });
    expect(checkProof(new Uint8Array())).toEqual({
      ok: false,
      error: "Bir ekran görüntüsü seç.",
    });
    const big = new Uint8Array(MAX_PROOF_BYTES + 1);
    big.set(png);
    expect(checkProof(big)).toEqual({
      ok: false,
      error: "Dosya en fazla 5 MB olabilir.",
    });
    expect(checkProof(Uint8Array.from([1, 2, 3]))).toEqual({
      ok: false,
      error: "Yalnız PNG ya da JPEG görüntü yükleyebilirsin.",
    });
  });
});
