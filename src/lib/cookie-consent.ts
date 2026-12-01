/** Çerez onayı (#68). Kişisel veri içermez: yalnız sürüm, iki tercih ve tarih. */
export const CONSENT_COOKIE = "martrin_cerez";
export const CONSENT_VERSION = 1;
export const CONSENT_MAX_AGE_SECONDS = 60 * 60 * 24 * 180;

export type Consent = {
  v: typeof CONSENT_VERSION;
  analitik: boolean;
  pazarlama: boolean;
  /** Onayın verildiği an (ISO 8601, UTC). */
  at: string;
};

export function makeConsent(
  prefs: { analitik: boolean; pazarlama: boolean },
  now = new Date(),
): Consent {
  return { v: CONSENT_VERSION, ...prefs, at: now.toISOString() };
}

export function serializeConsent(consent: Consent): string {
  return encodeURIComponent(JSON.stringify(consent));
}

/** Çerez değerini okur; bozuk, eksik ya da eski sürümlü değerde `null` (onay yok sayılır). */
export function parseConsent(value: string | null | undefined): Consent | null {
  if (!value) return null;
  try {
    const data: unknown = JSON.parse(decodeURIComponent(value));
    if (
      typeof data === "object" &&
      data !== null &&
      "v" in data &&
      data.v === CONSENT_VERSION &&
      "analitik" in data &&
      typeof data.analitik === "boolean" &&
      "pazarlama" in data &&
      typeof data.pazarlama === "boolean" &&
      "at" in data &&
      typeof data.at === "string"
    )
      return {
        v: CONSENT_VERSION,
        analitik: data.analitik,
        pazarlama: data.pazarlama,
        at: data.at,
      };
  } catch {
    // Bozuk değer: onay yok sayılır.
  }
  return null;
}

/** `document.cookie` metninden onay çerezini bulur. */
export function readConsentFromCookieHeader(header: string): Consent | null {
  const entry = header
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${CONSENT_COOKIE}=`));
  return parseConsent(entry?.slice(CONSENT_COOKIE.length + 1));
}
