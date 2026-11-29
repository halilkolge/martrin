"use client";

import { useState, type FormEvent } from "react";

import { FormMessage } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";

import { saveConsent, useCookieConsent } from "./use-cookie-consent";

type Key = "zorunlu" | "analitik" | "pazarlama";

// Metinler prototipten (design/prototype/src/pages/Trust.tsx → COOKIES).
const COOKIES: { key: Key; title: string; text: string; locked?: boolean }[] = [
  {
    key: "zorunlu",
    title: "Zorunlu çerezler",
    text: "Oturum, sepet ve güvenlik için gerekir. Kapatılamaz.",
    locked: true,
  },
  {
    key: "analitik",
    title: "Analitik çerezler",
    text: "Hangi sayfaların kullanıldığını anonim olarak ölçer.",
  },
  {
    key: "pazarlama",
    title: "Pazarlama çerezleri",
    text: "Sana uygun kampanya ve alan önerileri göstermemizi sağlar.",
  },
];

export function CookiePreferences() {
  const { ready, consent } = useCookieConsent();
  // Form yalnız ilk okumada kayıtlı onaydan başlar; kaydettikten sonra yeniden kurulmaz (mesaj kaybolmasın).
  if (!ready) return null;
  return (
    <PreferencesForm
      initial={{
        analitik: consent?.analitik ?? false,
        pazarlama: consent?.pazarlama ?? false,
      }}
    />
  );
}

function PreferencesForm({
  initial,
}: {
  initial: { analitik: boolean; pazarlama: boolean };
}) {
  const [prefs, setPrefs] = useState(initial);
  const [saved, setSaved] = useState<typeof initial | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaved(prefs);
    saveConsent(prefs);
  }

  const value = (key: Key) => (key === "zorunlu" ? true : prefs[key]);
  const toggle = (key: Key) => {
    if (key === "zorunlu") return;
    setPrefs((current) => ({ ...current, [key]: !current[key] }));
  };

  return (
    <form onSubmit={onSubmit} className="grid gap-3">
      {COOKIES.map((cookie) => {
        const on = value(cookie.key);
        const id = `cerez-${cookie.key}`;
        return (
          <div
            key={cookie.key}
            className="flex items-center gap-4 rounded-2xl bg-paper px-4 py-4"
          >
            <div className="min-w-0 flex-1">
              <label
                htmlFor={id}
                className="cursor-pointer font-display text-[16px] font-medium"
              >
                {cookie.title}
              </label>
              <p className="text-[14px] text-muted">{cookie.text}</p>
            </div>
            <button
              id={id}
              type="button"
              role="switch"
              aria-checked={on}
              disabled={cookie.locked}
              onClick={() => toggle(cookie.key)}
              className={`relative h-7 w-12 shrink-0 rounded-full transition ${on ? "bg-ink" : "bg-line"} ${cookie.locked ? "cursor-not-allowed opacity-60" : ""}`}
            >
              <span
                className={`absolute left-1 top-1 size-5 rounded-full transition-transform ${on ? "translate-x-5 bg-lime" : "bg-white"}`}
              />
            </button>
          </div>
        );
      })}
      <div className="flex flex-wrap gap-2 pt-1">
        <Button type="submit" size="lg">
          Tercihleri kaydet
        </Button>
        <Button
          variant="dark"
          size="lg"
          onClick={() => setPrefs({ analitik: true, pazarlama: true })}
        >
          Tümünü aç
        </Button>
        <Button
          variant="ghost"
          size="lg"
          onClick={() => setPrefs({ analitik: false, pazarlama: false })}
        >
          Yalnızca zorunlu
        </Button>
      </div>
      <div aria-live="polite">
        {saved ? (
          <FormMessage tone="success">
            Tercihlerin kaydedildi. Analitik{" "}
            {saved.analitik ? "açık" : "kapalı"}, pazarlama{" "}
            {saved.pazarlama ? "açık" : "kapalı"}. İstediğin zaman buradan
            değiştirebilirsin.
          </FormMessage>
        ) : null}
      </div>
    </form>
  );
}
