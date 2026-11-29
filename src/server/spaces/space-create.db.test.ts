import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq, inArray } from "drizzle-orm";

import { db, sql } from "@/db/client";
import { spaces } from "@/db/schema/spaces";
import { users } from "@/db/schema/users";
import type { SpaceFormInput } from "@/lib/space-form";

import {
  createOwnedSpace,
  getOwnedSpaceDetails,
  updateOwnedSpace,
} from "./owner";

const OWNER = "test.alansahibi@martrin.example";
const OTHER = "bogazici@martrin.example";
let ownerId = "";
let otherId = "";
const created: string[] = [];

const form: SpaceFormInput = {
  title: "Oluşturma Testi Billboard",
  type: "billboard",
  city: "İstanbul",
  district: "Beşiktaş",
  neighborhood: "",
  lat: "41.043",
  lng: "29.005",
  width: "12",
  height: "4",
  lit: true,
  digital: false,
  facing: "Güney",
  printOption: "extra",
  estDailyViews: "45000",
};

beforeAll(async () => {
  const rows = await db
    .select({ id: users.id, email: users.email })
    .from(users)
    .where(inArray(users.email, [OWNER, OTHER]));
  ownerId = rows.find((r) => r.email === OWNER)?.id ?? "";
  otherId = rows.find((r) => r.email === OTHER)?.id ?? "";
  if (!ownerId || !otherId) throw new Error("Seed eksik: pnpm db:seed.");
});

describe("alan oluşturma ve düzenleme", () => {
  it("yeni alan onay bekler ve sahibi oturumdaki kullanıcıdır", async () => {
    const result = await createOwnedSpace(ownerId, form);
    expect(result.status).toBe("saved");
    const id = result.status === "saved" ? result.id : "";
    created.push(id);
    const [row] = await db
      .select({
        status: spaces.status,
        ownerId: spaces.ownerId,
        facing: spaces.facing,
      })
      .from(spaces)
      .where(eq(spaces.id, id));
    expect(row).toEqual({ status: "pending", ownerId, facing: "Güney" });
    expect((await getOwnedSpaceDetails(ownerId, id))?.form).toMatchObject({
      lat: "41.043",
      lng: "29.005",
      width: "12",
    });
  });

  it("geçersiz girdiyi kaydetmez", async () => {
    expect(
      await createOwnedSpace(ownerId, { ...form, lat: "48.85", lng: "2.35" }),
    ).toEqual({
      status: "invalid",
      errors: { location: "Konum Türkiye sınırları içinde olmalı." },
    });
  });

  it("sahibi günceller; başkası güncelleyemez; yayındaki alan kilitli", async () => {
    const id = created[0] ?? "";
    expect(
      await updateOwnedSpace(ownerId, id, {
        ...form,
        title: "Yeni Başlık",
        width: "12,5",
      }),
    ).toEqual({ status: "saved", id });
    expect(
      await updateOwnedSpace(otherId, id, { ...form, title: "Ele geçirildi" }),
    ).toEqual({
      status: "not_found",
    });
    await db.update(spaces).set({ status: "active" }).where(eq(spaces.id, id));
    expect(
      await updateOwnedSpace(ownerId, id, {
        ...form,
        title: "Onaysız değişiklik",
      }),
    ).toEqual({
      status: "locked",
    });
    const [row] = await db
      .select({ title: spaces.title, widthCm: spaces.widthCm })
      .from(spaces)
      .where(eq(spaces.id, id));
    expect(row).toEqual({ title: "Yeni Başlık", widthCm: 1250 });
  });
});

afterAll(async () => {
  if (created.length)
    await db.delete(spaces).where(inArray(spaces.id, created));
  await sql.end();
});
