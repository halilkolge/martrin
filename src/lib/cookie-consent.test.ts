import { describe, expect, it } from "vitest";

import {
  makeConsent,
  parseConsent,
  readConsentFromCookieHeader,
  serializeConsent,
} from "./cookie-consent";

describe("çerez onayı", () => {
  const consent = makeConsent(
    { analitik: true, pazarlama: false },
    new Date("2026-11-29T10:00:00Z"),
  );

  it("yazılan değeri aynen geri okur", () => {
    expect(parseConsent(serializeConsent(consent))).toEqual({
      v: 1,
      analitik: true,
      pazarlama: false,
      at: "2026-11-29T10:00:00.000Z",
    });
  });

  it.each([
    null,
    "",
    "bozuk",
    encodeURIComponent("{"),
    encodeURIComponent(JSON.stringify({ v: 1, analitik: true })),
    encodeURIComponent(JSON.stringify({ ...consent, v: 0 })),
    encodeURIComponent(JSON.stringify({ ...consent, analitik: "evet" })),
  ])("%j onay sayılmaz", (value) => {
    expect(parseConsent(value)).toBeNull();
  });

  it("çerez başlığından onay çerezini bulur", () => {
    const header = `a=1; martrin_cerez=${serializeConsent(consent)}; b=2`;
    expect(readConsentFromCookieHeader(header)?.analitik).toBe(true);
    expect(readConsentFromCookieHeader("a=1; b=2")).toBeNull();
  });
});
