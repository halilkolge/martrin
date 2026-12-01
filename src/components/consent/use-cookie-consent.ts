"use client";

import { useMemo, useSyncExternalStore } from "react";

import {
  CONSENT_COOKIE,
  CONSENT_MAX_AGE_SECONDS,
  makeConsent,
  readConsentFromCookieHeader,
  serializeConsent,
  type Consent,
} from "@/lib/cookie-consent";

const CHANGE_EVENT = "martrin-cerez-degisti";

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => window.removeEventListener(CHANGE_EVENT, onChange);
}

/** Tercihleri çereze yazar ve aynı sayfadaki dinleyicilere haber verir. */
export function saveConsent(prefs: { analitik: boolean; pazarlama: boolean }) {
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${CONSENT_COOKIE}=${serializeConsent(makeConsent(prefs))}; Max-Age=${CONSENT_MAX_AGE_SECONDS}; Path=/; SameSite=Lax${secure}`;
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/**
 * Çerez onayını okur. Sunucuda ve ilk çizimde `ready: false` döner; band yalnız
 * tarayıcıda onay olmadığı görülünce çıkar (sunucu HTML'inde yok, titreme olmaz).
 */
export function useCookieConsent(): {
  ready: boolean;
  consent: Consent | null;
} {
  const header = useSyncExternalStore(
    subscribe,
    () => document.cookie,
    () => null,
  );
  return useMemo(
    () => ({
      ready: header !== null,
      consent: header === null ? null : readConsentFromCookieHeader(header),
    }),
    [header],
  );
}
