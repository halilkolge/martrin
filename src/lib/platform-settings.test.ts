import { describe, expect, it } from "vitest";

import { formErrors } from "./influencer-profile-form";
import { formatSetting, settingsFormSchema } from "./platform-settings";

describe("settingsFormSchema", () => {
  it("geçerli girdiyi değerlere çevirir", () => {
    expect(
      settingsFormSchema.parse({
        minFollowers: "6.000",
        proofAutoApproveHours: "48",
        fieldInspectionFee: "3.750",
      }),
    ).toEqual({
      minFollowers: 6_000,
      proofAutoApproveHours: 48,
      fieldInspectionFeeKurus: 375_000,
    });
  });

  it("sınır dışı ve hatalı girdileri kendi mesajıyla reddeder", () => {
    const result = settingsFormSchema.safeParse({
      minFollowers: "10.000.001",
      proofAutoApproveHours: "0",
      fieldInspectionFee: "abc",
    });
    expect(result.success ? {} : formErrors(result.error)).toEqual({
      minFollowers: "0 ile 10.000.000 arasında bir sayı yaz.",
      proofAutoApproveHours: "1 ile 720 saat arasında bir sayı yaz.",
      fieldInspectionFee: "Fiyatı yaz. Örnek: 1.490",
    });
  });

  it("721 saati reddeder, 0 takipçiyi kabul eder", () => {
    const result = settingsFormSchema.safeParse({
      minFollowers: "0",
      proofAutoApproveHours: "721",
      fieldInspectionFee: "0",
    });
    expect(result.success ? {} : formErrors(result.error)).toEqual({
      proofAutoApproveHours: "1 ile 720 saat arasında bir sayı yaz.",
    });
  });
});

describe("formatSetting", () => {
  it("değeri türüne göre gösterir", () => {
    expect(formatSetting("fieldInspectionFeeKurus", 350_000)).toBe("₺3.500");
    expect(formatSetting("proofAutoApproveHours", 72)).toBe("72 saat");
    expect(formatSetting("minFollowers", 5_000)).toBe("5.000");
    expect(formatSetting("minFollowers", null)).toBe("—");
  });
});
