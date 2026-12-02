import { describe, expect, it } from "vitest";

import {
  fieldErrors,
  forgotPasswordSchema,
  resetPasswordSchema,
  signInSchema,
  signUpSchema,
} from "./auth-schemas";

function errorsOf(result: ReturnType<typeof signUpSchema.safeParse>) {
  return result.success ? {} : fieldErrors(result.error);
}

describe("auth form şemaları", () => {
  it("geçerli kayıt ve giriş girdisini kabul eder", () => {
    expect(
      signUpSchema.safeParse({
        name: "Deneme Marka",
        email: " deneme@ornek.test ",
        password: "a".repeat(10),
        accountType: "advertiser",
      }).success,
    ).toBe(true);
    expect(
      signInSchema.safeParse({ email: "deneme@ornek.test", password: "x" })
        .success,
    ).toBe(true);
    expect(
      forgotPasswordSchema.safeParse({ email: "deneme@ornek.test" }).success,
    ).toBe(true);
    expect(
      resetPasswordSchema.safeParse({ password: "a".repeat(128) }).success,
    ).toBe(true);
  });

  it("boş alanları, hatalı e-postayı ve şifre sınırlarını Türkçe mesajla reddeder", () => {
    expect(
      errorsOf(signUpSchema.safeParse({ name: "", email: "", password: "" })),
    ).toEqual({
      name: "Bu alanı doldur.",
      email: "Bu alanı doldur.",
      password: "Bu alanı doldur.",
      accountType: "Hesap türünü seç.",
    });
    expect(
      errorsOf(
        signUpSchema.safeParse({
          name: "A",
          email: "eposta-degil",
          password: "a".repeat(9),
          accountType: "influencer",
        }),
      ),
    ).toEqual({
      email: "Geçerli bir e-posta adresi yaz.",
      password: "Şifre en az 10 karakter olmalı.",
    });
    expect(
      errorsOf(
        signUpSchema.safeParse({
          name: "A",
          email: "a@ornek.test",
          password: "a".repeat(129),
          accountType: "space_owner",
        }),
      ),
    ).toEqual({ password: "Şifre en fazla 128 karakter olabilir." });
  });

  it("hesap türü yalnız reklam veren, influencer ya da alan sahibi olabilir (#125)", () => {
    const base = { name: "A", email: "a@ornek.test", password: "a".repeat(10) };
    for (const accountType of ["advertiser", "influencer", "space_owner"])
      expect(signUpSchema.safeParse({ ...base, accountType }).success).toBe(
        true,
      );
    for (const accountType of ["admin", "agency", "", undefined])
      expect(
        errorsOf(signUpSchema.safeParse({ ...base, accountType })),
      ).toEqual({ accountType: "Hesap türünü seç." });
  });
});
