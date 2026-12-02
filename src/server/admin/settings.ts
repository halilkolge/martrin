import { desc, eq, inArray } from "drizzle-orm";

import { db } from "@/db/client";
import { platformSettingChanges, platformSettings } from "@/db/schema/settings";
import { users } from "@/db/schema/users";
import { formErrors } from "@/lib/influencer-profile-form";
import {
  DEFAULT_SETTINGS,
  SETTING_KEYS,
  settingsFormSchema,
  type SettingKey,
  type Settings,
  type SettingsFormInput,
} from "@/lib/platform-settings";

// Yazma işlemleri yalnız yönetici içindir; çağıran sunucu işlemi requireRole("/yonetim") ile başlar (#63).

/** Kayıtlı ayarlar; eksik ya da bozuk değerde tanımlı varsayılan. */
/** `executor`: işlem içinden çağrılıyorsa aynı işlem (havuz tek bağlantılı, ayrı bağlantı beklerse kilitlenir). */
export async function getSettings(
  executor: Pick<typeof db, "select"> = db,
): Promise<Settings> {
  const rows = await executor
    .select({ key: platformSettings.key, value: platformSettings.value })
    .from(platformSettings)
    .where(inArray(platformSettings.key, SETTING_KEYS));
  const settings = { ...DEFAULT_SETTINGS };
  for (const row of rows) {
    if (typeof row.value === "number" && Number.isSafeInteger(row.value))
      settings[row.key as SettingKey] = row.value;
  }
  return settings;
}

export type SaveSettingsResult =
  | { status: "saved"; changed: SettingKey[] }
  | { status: "invalid"; errors: Record<string, string> };

/** Değişen ayarları kaydeder ve her biri için günlüğe eski/yeni değeri yazar (tek işlem). */
export async function saveSettings(
  adminId: string,
  input: SettingsFormInput,
): Promise<SaveSettingsResult> {
  const parsed = settingsFormSchema.safeParse(input);
  if (!parsed.success)
    return { status: "invalid", errors: formErrors(parsed.error) };

  const current = await getSettings();
  const changed = SETTING_KEYS.filter(
    (key) => parsed.data[key] !== current[key],
  );
  if (!changed.length) return { status: "saved", changed };

  await db.transaction(async (tx) => {
    for (const key of changed) {
      const value = parsed.data[key];
      await tx
        .insert(platformSettings)
        .values({ key, value, updatedBy: adminId })
        .onConflictDoUpdate({
          target: platformSettings.key,
          set: { value, updatedBy: adminId, updatedAt: new Date() },
        });
      await tx.insert(platformSettingChanges).values({
        key,
        oldValue: current[key],
        newValue: value,
        changedBy: adminId,
      });
    }
  });
  return { status: "saved", changed };
}

export type SettingChange = {
  id: string;
  key: string;
  oldValue: unknown;
  newValue: unknown;
  changedAt: Date;
  changedBy: string | null;
};

export async function listSettingChanges(limit = 20): Promise<SettingChange[]> {
  return db
    .select({
      id: platformSettingChanges.id,
      key: platformSettingChanges.key,
      oldValue: platformSettingChanges.oldValue,
      newValue: platformSettingChanges.newValue,
      changedAt: platformSettingChanges.changedAt,
      changedBy: users.displayName,
    })
    .from(platformSettingChanges)
    .leftJoin(users, eq(users.id, platformSettingChanges.changedBy))
    .orderBy(desc(platformSettingChanges.changedAt))
    .limit(limit);
}
