import { describe, expect, it } from "vitest";

import { applicationFormSchema, briefFormSchema } from "./brief-form";
import { formErrors } from "./influencer-profile-form";

const TODAY = "2026-12-02";
const valid = {
  title: "Kış kampanyası için yerel tanıtım",
  description: "İzmir'de iki hafta görünürlük istiyoruz.",
  city: "İzmir",
  channels: ["instagram", "billboard", "instagram"],
  budgetMin: "25.000",
  budgetMax: "50.000",
  deadline: "2026-12-20",
};

function errors(input: Partial<typeof valid>) {
  const result = briefFormSchema(TODAY).safeParse({ ...valid, ...input });
  return result.success ? {} : formErrors(result.error);
}

describe("ilan formu (#34)", () => {
  it("geçerli ilanı kuruşa çevirir, tekrarlanan kanalı atar", () => {
    expect(briefFormSchema(TODAY).parse(valid)).toEqual({
      title: valid.title,
      description: valid.description,
      city: "İzmir",
      channels: ["instagram", "billboard"],
      budgetMinKurus: 2_500_000,
      budgetMaxKurus: 5_000_000,
      deadline: "2026-12-20",
    });
    expect(errors({ city: "Tüm Türkiye", deadline: TODAY })).toEqual({});
  });

  it("her hatayı kendi alanında verir", () => {
    expect(errors({ title: " ", description: "" })).toEqual({
      title: "Bu alanı doldur.",
      description: "Bu alanı doldur.",
    });
    expect(errors({ city: "Paris" })).toEqual({ city: "Şehri seç." });
    expect(errors({ channels: [] })).toEqual({
      channels: "En az bir kanal seç.",
    });
    expect(errors({ channels: ["radyo"] })).toEqual({
      channels: "En az bir kanal seç.",
    });
    expect(errors({ budgetMin: "abc", budgetMax: "0" })).toEqual({
      budgetMin: "Tutarı yaz. Örnek: 25.000",
      budgetMax: "Tutar sıfırdan büyük olmalı.",
    });
    expect(errors({ budgetMin: "50.000", budgetMax: "25.000" })).toEqual({
      budgetMax: "Üst sınır alt sınırdan küçük olamaz.",
    });
    expect(errors({ deadline: "2026-12-01" })).toEqual({
      deadline: "Geçmiş bir tarih seçemezsin.",
    });
    expect(errors({ deadline: "2027-06-01" })).toEqual({
      deadline: "Son gün en çok 180 gün sonrası olabilir.",
    });
    expect(errors({ deadline: "" })).toEqual({ deadline: "Son günü seç." });
  });
});

describe("başvuru formu (#34)", () => {
  it("fiyatı kuruşa çevirir, mesajı kırpar", () => {
    expect(
      applicationFormSchema.parse({ price: "12.500", message: " 3 Reels " }),
    ).toEqual({ priceKurus: 1_250_000, message: "3 Reels" });
  });

  it("boş ya da hatalı girdiyi reddeder", () => {
    const result = applicationFormSchema.safeParse({ price: "", message: "" });
    expect(result.success ? {} : formErrors(result.error)).toEqual({
      price: "Tutarı yaz. Örnek: 25.000",
      message: "Ne sunduğunu yaz.",
    });
  });
});
