import { z } from "zod";

import { addDays, isDay } from "./availability";
import { formatTRY } from "./format-try";
import { CITIES } from "./influencer-options";
import { parseTRY } from "./parse-try";
import { MAX_PRICE_KURUS } from "./space-price-form";

// İlan ve başvuru formları (#34). Aynı şema istemcide ve sunucuda çalışır.

const REQUIRED = "Bu alanı doldur.";
export const ALL_TURKEY = "Tüm Türkiye";
export const BRIEF_CITIES = [ALL_TURKEY, ...CITIES];
/** Son gün bugünden en çok bu kadar gün sonra olabilir. */
export const MAX_DEADLINE_DAYS = 180;

export const BRIEF_CHANNELS = [
  ["instagram", "Instagram"],
  ["tiktok", "TikTok"],
  ["youtube", "YouTube"],
  ["billboard", "Billboard"],
  ["megalight", "Megalight"],
  ["clp", "Durak / CLP"],
  ["avm_led", "AVM Ekranı"],
  ["avm_stand", "AVM Stant"],
  ["dooh", "Dijital Ekran"],
  ["vehicle", "Araç Giydirme"],
] as const;

export type BriefChannel = (typeof BRIEF_CHANNELS)[number][0];
export const CHANNEL_LABEL = Object.fromEntries(BRIEF_CHANNELS) as Record<
  BriefChannel,
  string
>;

function price(
  value: string,
  path: string,
  fail: (path: string, message: string) => void,
): number {
  const kurus = parseTRY(value);
  if (kurus === null) fail(path, "Tutarı yaz. Örnek: 25.000");
  else if (kurus === 0) fail(path, "Tutar sıfırdan büyük olmalı.");
  else if (kurus > MAX_PRICE_KURUS)
    fail(path, `Tutar en fazla ${formatTRY(MAX_PRICE_KURUS)} olabilir.`);
  return kurus ?? 0;
}

/** `today` İstanbul günü (YYYY-MM-DD); son gün bugün ile bugün + 180 gün arasında olmalı. */
export function briefFormSchema(today: string) {
  return z
    .object({
      title: z.string(),
      description: z.string(),
      city: z.string(),
      channels: z.array(z.string()),
      budgetMin: z.string(),
      budgetMax: z.string(),
      deadline: z.string(),
    })
    .transform((input, ctx) => {
      const fail = (path: string, message: string) =>
        ctx.addIssue({ code: "custom", path: [path], message });

      const title = input.title.trim();
      if (!title) fail("title", REQUIRED);
      else if (title.length > 100)
        fail("title", "Başlık en fazla 100 karakter.");

      const description = input.description.trim();
      if (!description) fail("description", REQUIRED);
      else if (description.length > 1000)
        fail("description", "Açıklama en fazla 1000 karakter.");

      if (!BRIEF_CITIES.includes(input.city)) fail("city", "Şehri seç.");

      const known = new Set<string>(BRIEF_CHANNELS.map(([value]) => value));
      const channels = [...new Set(input.channels)];
      if (!channels.length || channels.some((c) => !known.has(c)))
        fail("channels", "En az bir kanal seç.");

      const budgetMinKurus = price(input.budgetMin, "budgetMin", fail);
      const budgetMaxKurus = price(input.budgetMax, "budgetMax", fail);
      if (budgetMinKurus && budgetMaxKurus && budgetMaxKurus < budgetMinKurus)
        fail("budgetMax", "Üst sınır alt sınırdan küçük olamaz.");

      const deadline = input.deadline;
      if (!isDay(deadline)) fail("deadline", "Son günü seç.");
      else if (deadline < today)
        fail("deadline", "Geçmiş bir tarih seçemezsin.");
      else if (deadline > addDays(today, MAX_DEADLINE_DAYS))
        fail(
          "deadline",
          `Son gün en çok ${MAX_DEADLINE_DAYS} gün sonrası olabilir.`,
        );

      return {
        title,
        description,
        city: input.city,
        channels: channels as BriefChannel[],
        budgetMinKurus,
        budgetMaxKurus,
        deadline,
      };
    });
}

export type BriefFormInput = z.input<ReturnType<typeof briefFormSchema>>;

export function briefFields(formData: FormData): BriefFormInput {
  const text = (key: string) => String(formData.get(key) ?? "");
  return {
    title: text("title"),
    description: text("description"),
    city: text("city"),
    channels: formData.getAll("channels").map(String),
    budgetMin: text("budgetMin"),
    budgetMax: text("budgetMax"),
    deadline: text("deadline"),
  };
}

export const applicationFormSchema = z
  .object({ price: z.string(), message: z.string() })
  .transform((input, ctx) => {
    const fail = (path: string, message: string) =>
      ctx.addIssue({ code: "custom", path: [path], message });
    const priceKurus = price(input.price, "price", fail);
    const message = input.message.trim();
    if (!message) fail("message", "Ne sunduğunu yaz.");
    else if (message.length > 500)
      fail("message", "Mesaj en fazla 500 karakter.");
    return { priceKurus, message };
  });

export type ApplicationFormInput = z.input<typeof applicationFormSchema>;

export function applicationFields(formData: FormData): ApplicationFormInput {
  return {
    price: String(formData.get("price") ?? ""),
    message: String(formData.get("message") ?? ""),
  };
}

export const APPLICATION_STATUS = {
  pending: { label: "Karar bekliyor", variant: "warning" },
  accepted: { label: "Kabul edildi", variant: "success" },
  rejected: { label: "Reddedildi", variant: "neutral" },
} as const;
