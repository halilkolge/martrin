import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq, inArray, sql as drizzleSql } from "drizzle-orm";

import { db, sql } from "@/db/client";
import { spaceBlocks } from "@/db/schema/availability";
import { orderItems, orders } from "@/db/schema/orders";
import { spaces } from "@/db/schema/spaces";
import { users } from "@/db/schema/users";
import { addDays, todayInIstanbul } from "@/lib/availability";

import {
  addOwnerBlock,
  cancelOption,
  getOwnerCalendar,
  getPublicAvailability,
  placeOption,
  removeOwnerBlock,
} from "./availability";

const OWNER = "test.alansahibi@martrin.example";
const ADVERTISER = "test.reklamveren@martrin.example";
const AGENCY = "test.ajans@martrin.example";
const ids = { owner: "", advertiser: "", agency: "" };
const createdSpaces: string[] = [];
const createdOrders: string[] = [];
const day = (offset: number) => addDays(todayInIstanbul(), offset);

async function addSpace(status: "active" | "pending") {
  const [row] = await db
    .insert(spaces)
    .values({
      ownerId: ids.owner,
      title: "Takvim Testi Billboard",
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
      status,
    })
    .returning({ id: spaces.id });
  if (!row) throw new Error("Test alanı eklenemedi.");
  createdSpaces.push(row.id);
  return row.id;
}

beforeAll(async () => {
  const rows = await db
    .select({ id: users.id, email: users.email })
    .from(users)
    .where(inArray(users.email, [OWNER, ADVERTISER, AGENCY]));
  ids.owner = rows.find((r) => r.email === OWNER)?.id ?? "";
  ids.advertiser = rows.find((r) => r.email === ADVERTISER)?.id ?? "";
  ids.agency = rows.find((r) => r.email === AGENCY)?.id ?? "";
  if (!ids.owner || !ids.advertiser || !ids.agency)
    throw new Error("Seed eksik: pnpm db:seed.");
});

describe("doluluk takvimi", () => {
  it("bloke kaydedilir; örtüşen bloke ve opsiyon çakışır", async () => {
    const spaceId = await addSpace("active");
    const saved = await addOwnerBlock(ids.owner, spaceId, {
      start: day(2),
      end: day(4),
    });
    expect(saved).toMatchObject({ status: "saved", expiresAt: null });
    expect(
      await addOwnerBlock(ids.owner, spaceId, { start: day(4), end: day(6) }),
    ).toEqual({ status: "conflict" });
    expect(
      await placeOption(ids.advertiser, spaceId, {
        start: day(0),
        end: day(2),
      }),
    ).toEqual({ status: "conflict" });

    const option = await placeOption(ids.advertiser, spaceId, {
      start: day(5),
      end: day(7),
    });
    expect(option.status).toBe("saved");
    const hours =
      option.status === "saved" && option.expiresAt
        ? (option.expiresAt.getTime() - Date.now()) / 3_600_000
        : 0;
    expect(hours).toBeGreaterThan(47.9);
    expect(hours).toBeLessThanOrEqual(48);

    const view = await getPublicAvailability(spaceId, null);
    expect(view.busy).toEqual([
      { start: day(2), end: day(4), kind: "blocked" },
      { start: day(5), end: day(7), kind: "option" },
    ]);
    expect(view.myOptions).toEqual([]);
    expect(
      (await getPublicAvailability(spaceId, ids.advertiser)).myOptions,
    ).toHaveLength(1);
  });

  it("veritabanı kısıtı örtüşen doğrudan kaydı da reddeder", async () => {
    const spaceId = await addSpace("active");
    const values = {
      spaceId,
      kind: "blocked" as const,
      startDate: day(1),
      endDate: day(3),
      createdBy: ids.owner,
    };
    await db.insert(spaceBlocks).values(values);
    await expect(
      db.insert(spaceBlocks).values({ ...values, startDate: day(3) }),
    ).rejects.toMatchObject({ cause: { code: "23P01" } });
  });

  it("iptal edilmemiş sipariş kalemiyle çakışma engellenir", async () => {
    const spaceId = await addSpace("active");
    const [order] = await db
      .insert(orders)
      .values({ advertiserId: ids.agency, status: "accepted", totalKurus: 0 })
      .returning({ id: orders.id });
    if (!order) throw new Error("Sipariş eklenemedi.");
    createdOrders.push(order.id);
    // İstanbul 10 ve 12. günler (UTC 21:00 = ertesi gün 00:00 İstanbul).
    await db.insert(orderItems).values({
      orderId: order.id,
      itemType: "space",
      spaceId,
      startDate: new Date(`${day(9)}T21:00:00Z`),
      endDate: new Date(`${day(11)}T21:00:00Z`),
      priceKurus: 0,
      commissionRateBp: 0,
    });
    expect(
      await addOwnerBlock(ids.owner, spaceId, { start: day(12), end: day(14) }),
    ).toEqual({ status: "conflict" });
    expect(
      (
        await addOwnerBlock(ids.owner, spaceId, {
          start: day(13),
          end: day(14),
        })
      ).status,
    ).toBe("saved");
    expect((await getPublicAvailability(spaceId, null)).busy[0]).toEqual({
      start: day(10),
      end: day(12),
      kind: "booked",
    });

    await db
      .update(orders)
      .set({ status: "cancelled" })
      .where(eq(orders.id, order.id));
    expect(
      (
        await addOwnerBlock(ids.owner, spaceId, {
          start: day(10),
          end: day(12),
        })
      ).status,
    ).toBe("saved");
  });

  it("süresi geçen opsiyon görünmez ve yerine yeni kayıt eklenebilir", async () => {
    const spaceId = await addSpace("active");
    const option = await placeOption(ids.advertiser, spaceId, {
      start: day(1),
      end: day(3),
    });
    if (option.status !== "saved") throw new Error("Opsiyon eklenemedi.");
    await db
      .update(spaceBlocks)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(spaceBlocks.id, option.id));

    expect((await getPublicAvailability(spaceId, null)).busy).toEqual([]);
    expect(
      (await placeOption(ids.agency, spaceId, { start: day(2), end: day(2) }))
        .status,
    ).toBe("saved");
    expect(
      (
        await placeOption(ids.advertiser, spaceId, {
          start: day(5),
          end: day(5),
        })
      ).status,
    ).toBe("saved");
  });

  it("sahiplik ve kurallar", async () => {
    const spaceId = await addSpace("active");
    const pendingId = await addSpace("pending");
    const range = { start: day(1), end: day(1) };

    expect(await addOwnerBlock(ids.advertiser, spaceId, range)).toEqual({
      status: "not_found",
    });
    expect(await placeOption(ids.advertiser, pendingId, range)).toEqual({
      status: "not_found",
    });
    expect(await getOwnerCalendar(ids.advertiser, spaceId)).toBeNull();

    const option = await placeOption(ids.advertiser, spaceId, range);
    if (option.status !== "saved") throw new Error("Opsiyon eklenemedi.");
    expect(
      await placeOption(ids.advertiser, spaceId, {
        start: day(3),
        end: day(3),
      }),
    ).toEqual({
      status: "invalid",
      errors: { form: "Bu alanda zaten bir opsiyonun var." },
    });
    expect(await cancelOption(ids.agency, option.id)).toBe("not_found");
    expect(await removeOwnerBlock(ids.owner, option.id)).toBe("not_found");

    const block = await addOwnerBlock(ids.owner, spaceId, {
      start: day(5),
      end: day(6),
    });
    if (block.status !== "saved") throw new Error("Bloke eklenemedi.");
    expect(await cancelOption(ids.advertiser, block.id)).toBe("not_found");
    expect(await removeOwnerBlock(ids.advertiser, block.id)).toBe("not_found");

    const calendar = await getOwnerCalendar(ids.owner, spaceId);
    expect(calendar?.blocks.map((b) => b.id)).toEqual([block.id]);
    expect(calendar?.options.map((o) => o.id)).toEqual([option.id]);

    expect(await removeOwnerBlock(ids.owner, block.id)).toBe("removed");
    expect(await cancelOption(ids.advertiser, option.id)).toBe("removed");
    expect((await getPublicAvailability(spaceId, null)).busy).toEqual([]);
  });

  it("geçersiz aralık kaydedilmez", async () => {
    const spaceId = await addSpace("active");
    expect(
      await addOwnerBlock(ids.owner, spaceId, { start: day(-1), end: day(1) }),
    ).toEqual({
      status: "invalid",
      errors: { start: "Geçmiş bir tarih seçemezsin." },
    });
  });
});

afterAll(async () => {
  if (createdOrders.length)
    await db.delete(orders).where(inArray(orders.id, createdOrders));
  if (createdSpaces.length)
    await db.delete(spaces).where(inArray(spaces.id, createdSpaces));
  await sql.end();
});
