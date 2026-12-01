import { z } from "zod";

import { formatTRY } from "./format-try";
import { parseTRY } from "./parse-try";

/** Yöneticinin değiştirebildiği ayarlar (#63). Komisyon oranları kırmızı riskli ayrı iş (#43). */
export const SETTINGS = {
  minFollowers: { label: "Influencer minimum takipçi", default: 5_000 },
  proofAutoApproveHours: {
    label: "Kanıt sonrası otomatik onay süresi",
    default: 72,
  },
  fieldInspectionFeeKurus: { label: "Saha denetimi ücreti", default: 350_000 },
} as const;

export type SettingKey = keyof typeof SETTINGS;
export type Settings = Record<SettingKey, number>;
export const SETTING_KEYS = Object.keys(SETTINGS) as SettingKey[];

export const DEFAULT_SETTINGS: Settings = {
  minFollowers: SETTINGS.minFollowers.default,
  proofAutoApproveHours: SETTINGS.proofAutoApproveHours.default,
  fieldInspectionFeeKurus: SETTINGS.fieldInspectionFeeKurus.default,
};

function wholeNumber(value: string): number | null {
  const text = value.trim().replace(/\./g, "");
  return /^\d{1,9}$/.test(text) ? Number(text) : null;
}

/** Form girdisi (metin) → ayar değerleri. */
export const settingsFormSchema = z
  .object({
    minFollowers: z.string(),
    proofAutoApproveHours: z.string(),
    fieldInspectionFee: z.string(),
  })
  .transform((input, ctx) => {
    const fail = (path: string, message: string) =>
      ctx.addIssue({ code: "custom", path: [path], message });

    const minFollowers = wholeNumber(input.minFollowers);
    if (minFollowers === null || minFollowers > 10_000_000)
      fail("minFollowers", "0 ile 10.000.000 arasında bir sayı yaz.");

    const hours = wholeNumber(input.proofAutoApproveHours);
    if (hours === null || hours < 1 || hours > 720)
      fail("proofAutoApproveHours", "1 ile 720 saat arasında bir sayı yaz.");

    const fee = parseTRY(input.fieldInspectionFee);
    if (fee === null) fail("fieldInspectionFee", "Fiyatı yaz. Örnek: 1.490");

    return {
      minFollowers: minFollowers ?? 0,
      proofAutoApproveHours: hours ?? 0,
      fieldInspectionFeeKurus: fee ?? 0,
    } satisfies Settings;
  });

export type SettingsFormInput = z.input<typeof settingsFormSchema>;

/** Günlükte değeri okunur gösterir: ücret TL, diğerleri sayı. */
export function formatSetting(key: SettingKey, value: unknown): string {
  if (typeof value !== "number") return "—";
  if (key === "fieldInspectionFeeKurus") return formatTRY(value);
  if (key === "proofAutoApproveHours") return `${value} saat`;
  return value.toLocaleString("tr-TR");
}
