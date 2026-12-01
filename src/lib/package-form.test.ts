import { describe, expect, it } from "vitest";

import { packageFormSchema } from "./package-form";
import { formErrors } from "./influencer-profile-form";

const valid = {
  title: "1 Reels",
  description: "Ürünle bir Reels videosu.",
  price: "38.000",
  deliveryDays: "5",
  active: true,
};

describe("packageFormSchema", () => {
  it("geçerli paketi kuruşa çevirir", () => {
    expect(packageFormSchema.parse(valid)).toEqual({
      title: "1 Reels",
      description: "Ürünle bir Reels videosu.",
      priceKurus: 3_800_000,
      deliveryDays: 5,
      active: true,
    });
  });

  it("hatalı alanları kendi mesajıyla reddeder", () => {
    const result = packageFormSchema.safeParse({
      title: "",
      description: "x".repeat(501),
      price: "0",
      deliveryDays: "91",
      active: false,
    });
    expect(result.success ? {} : formErrors(result.error)).toEqual({
      title: "Bu alanı doldur.",
      description: "İçerik açıklaması en fazla 500 karakter.",
      price: "Fiyat sıfırdan büyük olmalı.",
      deliveryDays: "Teslim süresi 1–90 gün olmalı.",
    });
  });
});
