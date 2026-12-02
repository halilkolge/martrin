import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { inArray } from "drizzle-orm";

import { db, sql } from "@/db/client";
import { briefs } from "@/db/schema/briefs";
import { users } from "@/db/schema/users";
import { addDays, todayInIstanbul } from "@/lib/availability";

import {
  applyToBrief,
  createBrief,
  decideApplication,
  getBriefView,
  listOpenBriefs,
} from "./briefs";

const EMAILS = {
  advertiser: "test.reklamveren@martrin.example",
  agency: "test.ajans@martrin.example",
  influencer: "test.influencer@martrin.example",
  owner: "test.alansahibi@martrin.example",
} as const;
type Who = keyof typeof EMAILS;
const viewers = {} as Record<Who, { id: string; role: string }>;
const created: string[] = [];
const today = todayInIstanbul();

const form = {
  title: "Test ilanı",
  description: "Test açıklaması.",
  city: "İzmir",
  channels: ["instagram", "billboard"],
  budgetMin: "10.000",
  budgetMax: "20.000",
  deadline: addDays(today, 10),
};
const offer = { price: "15.000", message: "2 Reels + 1 hafta billboard" };

async function newBrief(who: Who = "advertiser") {
  const result = await createBrief(viewers[who], form, today);
  if (result.status !== "saved") throw new Error("İlan eklenemedi.");
  created.push(result.id);
  return result.id;
}

beforeAll(async () => {
  const rows = await db
    .select({ id: users.id, email: users.email, role: users.role })
    .from(users)
    .where(inArray(users.email, Object.values(EMAILS)));
  for (const who of Object.keys(EMAILS) as Who[]) {
    const row = rows.find((r) => r.email === EMAILS[who]);
    if (!row) throw new Error("Seed eksik: pnpm db:seed.");
    viewers[who] = { id: row.id, role: row.role };
  }
});

describe("ilan ve başvuru (#34)", () => {
  it("yalnız reklam veren ve ajans ilan açar; geçersiz form kaydedilmez", async () => {
    expect(await createBrief(viewers.influencer, form, today)).toEqual({
      status: "forbidden",
    });
    expect(
      await createBrief(viewers.agency, { ...form, channels: [] }, today),
    ).toEqual({
      status: "invalid",
      errors: { channels: "En az bir kanal seç." },
    });
    const id = await newBrief("agency");
    const listed = (await listOpenBriefs(today)).find((b) => b.id === id);
    expect(listed).toMatchObject({
      title: "Test ilanı",
      channels: ["instagram", "billboard"],
      budgetMinKurus: 1_000_000,
      applications: 0,
    });
  });

  it("satıcı bir kez başvurur; sahip ve reklam veren başvuramaz; sahip başvuruları görür", async () => {
    const id = await newBrief();
    expect(await applyToBrief(viewers.advertiser, id, offer, today)).toEqual({
      status: "forbidden",
    });
    expect(
      await applyToBrief(
        viewers.influencer,
        id,
        { ...offer, price: "" },
        today,
      ),
    ).toEqual({
      status: "invalid",
      errors: { price: "Tutarı yaz. Örnek: 25.000" },
    });
    expect(
      (await applyToBrief(viewers.influencer, id, offer, today)).status,
    ).toBe("saved");
    expect(await applyToBrief(viewers.influencer, id, offer, today)).toEqual({
      status: "invalid",
      errors: { form: "Bu ilana zaten başvurdun." },
    });
    expect((await applyToBrief(viewers.owner, id, offer, today)).status).toBe(
      "saved",
    );

    const asOwner = await getBriefView(id, viewers.advertiser, today);
    expect(asOwner?.isOwner).toBe(true);
    expect(asOwner?.brief.applications).toBe(2);
    expect(asOwner?.applications.map((a) => a.priceKurus)).toEqual([
      1_500_000, 1_500_000,
    ]);

    const asSeller = await getBriefView(id, viewers.influencer, today);
    expect(asSeller?.applications).toEqual([]);
    expect(asSeller?.mine?.status).toBe("pending");
    expect(asSeller?.canApply).toBe(false);

    const asOther = await getBriefView(id, viewers.agency, today);
    expect(asOther).toMatchObject({
      isOwner: false,
      canApply: false,
      mine: null,
    });
    expect(asOther?.applications).toEqual([]);
    expect((await getBriefView(id, null, today))?.applications).toEqual([]);
  });

  it("yalnız ilan sahibi, yalnız bekleyen başvuruya karar verir", async () => {
    const id = await newBrief();
    const applied = await applyToBrief(viewers.influencer, id, offer, today);
    if (applied.status !== "saved") throw new Error("Başvuru eklenemedi.");
    expect(
      await decideApplication(viewers.agency.id, applied.id, "accept"),
    ).toBe("not_found");
    expect(
      await decideApplication(viewers.influencer.id, applied.id, "accept"),
    ).toBe("not_found");
    expect(
      await decideApplication(viewers.advertiser.id, applied.id, "accept"),
    ).toBe("done");
    expect(
      await decideApplication(viewers.advertiser.id, applied.id, "reject"),
    ).toBe("not_found");
    expect(
      (await getBriefView(id, viewers.influencer, today))?.mine?.status,
    ).toBe("accepted");
    expect(
      await decideApplication(viewers.advertiser.id, "yok", "accept"),
    ).toBe("not_found");
  });

  it("son günü geçen ilan listede yok ve başvuru almaz", async () => {
    const id = await newBrief();
    await sql`update briefs set deadline = ${addDays(today, -1)} where id = ${id}`;
    expect((await listOpenBriefs(today)).some((b) => b.id === id)).toBe(false);
    expect(await applyToBrief(viewers.influencer, id, offer, today)).toEqual({
      status: "invalid",
      errors: { form: "Bu ilanın son günü geçti, başvuru alınmıyor." },
    });
    expect((await getBriefView(id, viewers.influencer, today))?.open).toBe(
      false,
    );
    expect(await getBriefView("yok", null, today)).toBeNull();
  });
});

afterAll(async () => {
  if (created.length)
    await db.delete(briefs).where(inArray(briefs.id, created));
  await sql.end();
});
