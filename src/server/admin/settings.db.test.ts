import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";

import { db, sql } from "@/db/client";
import { platformSettingChanges, platformSettings } from "@/db/schema/settings";
import { users } from "@/db/schema/users";
import { DEFAULT_SETTINGS } from "@/lib/platform-settings";

import { getSettings, listSettingChanges, saveSettings } from "./settings";

let adminId = "";

async function reset() {
  await db.delete(platformSettingChanges);
  await db.delete(platformSettings);
}

beforeAll(async () => {
  const [admin] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, "test.yonetici@martrin.example"));
  adminId = admin?.id ?? "";
  if (!adminId) throw new Error("Seed eksik: pnpm db:seed.");
  await reset();
});

describe("platform ayarları", () => {
  it("kayıt yokken varsayılanları döndürür", async () => {
    expect(await getSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it("yalnız değişen ayarı kaydeder ve günlüğe eski/yeni değeri yazar", async () => {
    const result = await saveSettings(adminId, {
      minFollowers: "6.000",
      proofAutoApproveHours: "72",
      fieldInspectionFee: "3.500",
    });
    expect(result).toEqual({ status: "saved", changed: ["minFollowers"] });
    expect((await getSettings()).minFollowers).toBe(6_000);
    const changes = await listSettingChanges();
    expect(changes).toHaveLength(1);
    expect(changes[0]).toMatchObject({
      key: "minFollowers",
      oldValue: 5_000,
      newValue: 6_000,
      changedBy: "Test Yönetici",
    });
  });

  it("değişiklik yoksa günlüğe yazmaz", async () => {
    expect(
      await saveSettings(adminId, {
        minFollowers: "6000",
        proofAutoApproveHours: "72",
        fieldInspectionFee: "₺3.500",
      }),
    ).toEqual({ status: "saved", changed: [] });
    expect(await listSettingChanges()).toHaveLength(1);
  });

  it("geçersiz girdide hiçbir şey değişmez", async () => {
    const result = await saveSettings(adminId, {
      minFollowers: "1",
      proofAutoApproveHours: "0",
      fieldInspectionFee: "3.500",
    });
    expect(result.status).toBe("invalid");
    expect((await getSettings()).minFollowers).toBe(6_000);
    expect(await listSettingChanges()).toHaveLength(1);
  });

  it("bozuk kayıtlı değerde varsayılana döner", async () => {
    await db
      .update(platformSettings)
      .set({ value: "bozuk" })
      .where(eq(platformSettings.key, "minFollowers"));
    expect((await getSettings()).minFollowers).toBe(
      DEFAULT_SETTINGS.minFollowers,
    );
  });
});

afterAll(async () => {
  await reset();
  await sql.end();
});
