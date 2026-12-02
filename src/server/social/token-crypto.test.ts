import { randomBytes } from "node:crypto";

import { afterEach, describe, expect, it, vi } from "vitest";

import { decryptToken, encryptToken, tokenKey } from "./token-crypto";

const key = randomBytes(32);

afterEach(() => vi.unstubAllEnvs());

describe("anahtar şifreleme", () => {
  it("şifreler ve geri çözer; düz metin şifreli veride görünmez", () => {
    const sealed = encryptToken("gizli-erisim-anahtari", key);
    expect(sealed).not.toContain("gizli");
    expect(sealed).not.toBe(encryptToken("gizli-erisim-anahtari", key));
    expect(decryptToken(sealed, key)).toBe("gizli-erisim-anahtari");
  });

  it("değiştirilmiş veriyi ve yanlış anahtarı reddeder", () => {
    const sealed = encryptToken("gizli", key);
    const parts = sealed.split(":");
    parts[3] = Buffer.from("baska").toString("base64");
    expect(() => decryptToken(parts.join(":"), key)).toThrow();
    expect(() => decryptToken(sealed, randomBytes(32))).toThrow();
    expect(() => decryptToken("duz-metin", key)).toThrow();
  });

  it("anahtar yoksa ya da 32 bayt değilse kapalıdır", () => {
    vi.stubEnv("SOCIAL_TOKEN_KEY", "");
    expect(tokenKey()).toBeNull();
    expect(() => encryptToken("x")).toThrow("SOCIAL_TOKEN_KEY");
    vi.stubEnv("SOCIAL_TOKEN_KEY", randomBytes(16).toString("base64"));
    expect(tokenKey()).toBeNull();
    vi.stubEnv("SOCIAL_TOKEN_KEY", key.toString("base64"));
    expect(tokenKey()?.equals(key)).toBe(true);
  });
});
