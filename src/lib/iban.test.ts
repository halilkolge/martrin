import { describe, expect, it } from "vitest";

import {
  ibanChecksumOk,
  ibanError,
  maskIban,
  normalizeIban,
  payoutFormSchema,
} from "./iban";

// IBAN kayıt kuruluşunun (SWIFT IBAN Registry) yayımladığı Türkiye örneği; gerçek hesap değil.
const REGISTRY_EXAMPLE = "TR330006100519786457841326";

/** Sentetik BBAN için sağlama hanelerini hesaplar (yalnız test). */
function withCheckDigits(bban: string): string {
  const numeric = `${bban}TR00`.replace(/[A-Z]/g, (c) =>
    String(c.charCodeAt(0) - 55),
  );
  const check = 98 - Number(BigInt(numeric) % BigInt(97));
  return `TR${String(check).padStart(2, "0")}${bban}`;
}

describe("IBAN (#141)", () => {
  it("geçerli IBAN'ı tanır; boşluk ve küçük harfi düzeltir", () => {
    expect(ibanError(REGISTRY_EXAMPLE)).toBeNull();
    const synthetic = withCheckDigits("0000100000000000000001");
    expect(ibanChecksumOk(synthetic)).toBe(true);
    expect(
      ibanError(synthetic.toLowerCase().replace(/(.{4})/g, "$1 ")),
    ).toBeNull();
    expect(normalizeIban(" tr33 0006 ")).toBe("TR330006");
  });

  it("her hatayı açık mesajla verir", () => {
    expect(ibanError("")).toBe("IBAN'ı yaz.");
    expect(ibanError("DE89370400440532013000")).toBe("IBAN TR ile başlamalı.");
    expect(ibanError("TR3300061005197864578413")).toBe(
      "IBAN 26 karakter olmalı, şu an 24.",
    );
    expect(ibanError("TR33000610051978645784132X")).toBe(
      "TR'den sonra yalnız rakam olmalı.",
    );
    // Tek hane değişince sağlama tutmaz.
    expect(ibanError("TR330006100519786457841327")).toBe(
      "IBAN geçersiz görünüyor. Rakamları kontrol et.",
    );
  });

  it("ekranda yalnız son 4 hane görünür", () => {
    expect(maskIban("1326")).toBe("TR•• •••• •••• •••• •••• •• 1326");
  });

  it("form şeması ödeme türü, IBAN ve şifre ister", () => {
    expect(
      payoutFormSchema.parse({
        payoutType: "exemption",
        iban: "tr33 0006 1005 1978 6457 8413 26",
        password: "x",
      }),
    ).toEqual({
      payoutType: "exemption",
      iban: REGISTRY_EXAMPLE,
      password: "x",
    });
    const result = payoutFormSchema.safeParse({
      payoutType: "kripto",
      iban: "",
      password: "",
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((i) => i.path[0])).toEqual([
      "payoutType",
      "iban",
      "password",
    ]);
  });
});
