import { describe, expect, it } from "vitest";

import { formErrors } from "./influencer-profile-form";
import { metersToCm, spaceFormSchema, type SpaceFormInput } from "./space-form";

const valid: SpaceFormInput = {
  title: "Beşiktaş Sahil Billboard",
  type: "billboard",
  city: "İstanbul",
  district: "Beşiktaş",
  neighborhood: "Sinanpaşa",
  lat: "41.0430",
  lng: "29.0050",
  width: "12,5",
  height: "4",
  lit: true,
  digital: false,
  facing: "Güney",
  printOption: "extra",
  estDailyViews: "45.000",
};

function errorsOf(value: SpaceFormInput) {
  const result = spaceFormSchema.safeParse(value);
  return result.success ? {} : formErrors(result.error);
}

describe("metersToCm", () => {
  it.each([
    ["12", 1200],
    ["12,5", 1250],
    ["0,75", 75],
    ["100", 10_000],
  ])("%s m → %i cm", (input, cm) => expect(metersToCm(input)).toBe(cm));

  it.each(["", "0", "0,05", "101", "abc", "-3", "1,234"])(
    "%j geçersiz",
    (input) => expect(metersToCm(input)).toBeNull(),
  );
});

describe("spaceFormSchema", () => {
  it("geçerli alanı dönüştürür", () => {
    expect(spaceFormSchema.parse(valid)).toEqual({
      title: "Beşiktaş Sahil Billboard",
      type: "billboard",
      city: "İstanbul",
      district: "Beşiktaş",
      neighborhood: "Sinanpaşa",
      lat: 41.043,
      lng: 29.005,
      widthCm: 1250,
      heightCm: 400,
      lit: true,
      digital: false,
      facing: "Güney",
      printOption: "extra",
      estDailyViews: 45_000,
    });
  });

  it("boş mahalle ve yön null olur", () => {
    expect(
      spaceFormSchema.parse({ ...valid, neighborhood: " ", facing: "" }),
    ).toMatchObject({ neighborhood: null, facing: null });
  });

  it("hatalı alanları kendi mesajıyla reddeder", () => {
    expect(
      errorsOf({
        ...valid,
        title: "",
        type: "uydurma",
        facing: "Yukarı",
        printOption: "",
        lat: "",
        width: "abc",
        estDailyViews: "0",
      }),
    ).toEqual({
      title: "Bu alanı doldur.",
      type: "Listeden bir seçenek seç.",
      facing: "Listeden bir seçenek seç.",
      printOption: "Listeden bir seçenek seç.",
      location: "Haritadan bir nokta seç ya da enlem ve boylamı yaz.",
      width: "Ölçüyü metre olarak yaz. Örnek: 12,5",
      estDailyViews: "Günlük görüntülenme 1 ile 10.000.000 arasında olmalı.",
    });
  });

  it("Türkiye dışındaki konumu reddeder", () => {
    expect(errorsOf({ ...valid, lat: "48.85", lng: "2.35" })).toEqual({
      location: "Konum Türkiye sınırları içinde olmalı.",
    });
  });
});
