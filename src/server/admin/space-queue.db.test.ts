import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq, inArray, sql as drizzleSql } from "drizzle-orm";

import { db, sql } from "@/db/client";
import { spaces } from "@/db/schema/spaces";
import { users } from "@/db/schema/users";

import { updateOwnedSpace } from "../spaces/owner";
import { listPendingSpaces, reviewSpace } from "./space-queue";

const ADMIN = "test.yonetici@martrin.example";
const OWNER = "test.alansahibi@martrin.example";
let adminId = "";
let ownerId = "";
const created: string[] = [];

async function pendingSpace(title: string) {
  const [row] = await db
    .insert(spaces)
    .values({
      ownerId,
      title,
      type: "billboard",
      city: "Test şehri",
      district: "Test ilçesi",
      location: drizzleSql`ST_SetSRID(ST_MakePoint(29.0, 41.04), 4326)`,
      widthCm: 1200,
      heightCm: 400,
      lit: true,
      digital: false,
      printOption: "extra",
      estDailyViews: 1,
      status: "pending",
    })
    .returning({ id: spaces.id });
  if (!row) throw new Error("Test alanı eklenemedi.");
  created.push(row.id);
  return row.id;
}

async function state(id: string) {
  const [row] = await db
    .select({
      status: spaces.status,
      rejectionReason: spaces.rejectionReason,
      reviewedBy: spaces.reviewedBy,
      reviewedAt: spaces.reviewedAt,
    })
    .from(spaces)
    .where(eq(spaces.id, id));
  return row;
}

beforeAll(async () => {
  const rows = await db
    .select({ id: users.id, email: users.email })
    .from(users)
    .where(inArray(users.email, [ADMIN, OWNER]));
  adminId = rows.find((r) => r.email === ADMIN)?.id ?? "";
  ownerId = rows.find((r) => r.email === OWNER)?.id ?? "";
  if (!adminId || !ownerId) throw new Error("Seed eksik: pnpm db:seed.");
});

describe("alan onay kuyruğu", () => {
  it("bekleyen alanları listeler, onaylar ve kararı kaydeder", async () => {
    const id = await pendingSpace("Kuyruk Testi Onay");
    expect((await listPendingSpaces()).map((s) => s.id)).toContain(id);
    expect(await reviewSpace(adminId, id, "approve")).toEqual({
      status: "done",
    });
    const row = await state(id);
    expect(row).toMatchObject({
      status: "active",
      rejectionReason: null,
      reviewedBy: adminId,
    });
    expect(row?.reviewedAt).toBeInstanceOf(Date);
    expect((await listPendingSpaces()).map((s) => s.id)).not.toContain(id);
  });

  it("gerekçesiz reddetmez; gerekçeyle reddeder", async () => {
    const id = await pendingSpace("Kuyruk Testi Red");
    expect(await reviewSpace(adminId, id, "reject", "  ")).toEqual({
      status: "invalid",
      errors: { reason: "Gerekçeyi yaz; alan sahibi görecek." },
    });
    expect((await state(id))?.status).toBe("pending");
    expect(
      await reviewSpace(adminId, id, "reject", "Konum hatalı görünüyor."),
    ).toEqual({
      status: "done",
    });
    expect(await state(id)).toMatchObject({
      status: "rejected",
      rejectionReason: "Konum hatalı görünüyor.",
    });
  });

  it("bekleyen olmayan alana karar verilmez, veri değişmez", async () => {
    const id = await pendingSpace("Kuyruk Testi Çift Karar");
    await reviewSpace(adminId, id, "approve");
    expect(await reviewSpace(adminId, id, "reject", "Geç kalan karar")).toEqual(
      {
        status: "not_pending",
      },
    );
    expect(await state(id)).toMatchObject({
      status: "active",
      rejectionReason: null,
    });
  });

  it("reddedilen alan sahibince düzenlenince yeniden onaya düşer", async () => {
    const id = await pendingSpace("Kuyruk Testi Yeniden");
    await reviewSpace(adminId, id, "reject", "Ölçü eksik.");
    const result = await updateOwnedSpace(ownerId, id, {
      title: "Kuyruk Testi Yeniden",
      type: "billboard",
      city: "Test şehri",
      district: "Test ilçesi",
      neighborhood: "",
      lat: "41.04",
      lng: "29.0",
      width: "12",
      height: "4",
      lit: true,
      digital: false,
      facing: "",
      printOption: "extra",
      estDailyViews: "10",
    });
    expect(result).toEqual({ status: "saved", id });
    expect(await state(id)).toMatchObject({
      status: "pending",
      rejectionReason: null,
    });
  });
});

afterAll(async () => {
  if (created.length)
    await db.delete(spaces).where(inArray(spaces.id, created));
  await sql.end();
});
