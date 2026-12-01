import { and, asc, eq, gte, isNull, lte, ne, or, sql } from "drizzle-orm";

import { db } from "@/db/client";
import { spaceBlocks } from "@/db/schema/availability";
import { orderItems, orders } from "@/db/schema/orders";
import { spaces } from "@/db/schema/spaces";
import {
  OPTION_HOURS,
  rangeSchema,
  todayInIstanbul,
  type BusyRange,
  type DayRange,
} from "@/lib/availability";
import { formErrors } from "@/lib/influencer-profile-form";

import { UUID_PATTERN } from "./get-by-id";

// Takvim (#25). Yazmalar alan satırını FOR UPDATE ile kilitleyen işlemde yapılır; aynı alana
// eşzamanlı iki kayıt sırayla denetlenir. Örtüşmeyi ayrıca göçteki EXCLUDE kısıtı engeller.
// Sipariş oluşturma (#31/#32) da aynı kilidi alıp space_blocks ile çakışmayı denetlemeli.

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Executor = typeof db | Tx;

export type CalendarEntry = DayRange & { id: string; expiresAt: Date | null };

export type WriteResult =
  | { status: "saved"; id: string; expiresAt: Date | null }
  | { status: "invalid"; errors: Record<string, string> }
  | { status: "not_found" }
  | { status: "conflict" };

const notExpired = or(
  isNull(spaceBlocks.expiresAt),
  sql`${spaceBlocks.expiresAt} > now()`,
);
// Sipariş kalemleri zaman damgası tutar; takvimde İstanbul günü olarak sayılır (bitiş dahil).
const itemStart = sql<string>`(${orderItems.startDate} at time zone 'Europe/Istanbul')::date::text`;
const itemEnd = sql<string>`(${orderItems.endDate} at time zone 'Europe/Istanbul')::date::text`;

/** Alanın `range` ile örtüşen (verilmezse bu aydan sonraki) dolu ve opsiyonlu günleri. */
async function busyRanges(
  executor: Executor,
  spaceId: string,
  range?: DayRange,
): Promise<BusyRange[]> {
  const from = range?.start ?? `${todayInIstanbul().slice(0, 7)}-01`;
  const blocks = await executor
    .select({
      start: spaceBlocks.startDate,
      end: spaceBlocks.endDate,
      kind: spaceBlocks.kind,
    })
    .from(spaceBlocks)
    .where(
      and(
        eq(spaceBlocks.spaceId, spaceId),
        notExpired,
        gte(spaceBlocks.endDate, from),
        range ? lte(spaceBlocks.startDate, range.end) : undefined,
      ),
    );
  const booked = await executor
    .select({ start: itemStart, end: itemEnd })
    .from(orderItems)
    .innerJoin(orders, eq(orders.id, orderItems.orderId))
    .where(
      and(
        eq(orderItems.spaceId, spaceId),
        ne(orders.status, "cancelled"),
        sql`${itemEnd} >= ${from}`,
        range ? sql`${itemStart} <= ${range.end}` : undefined,
      ),
    );
  return [
    ...blocks,
    ...booked.map((item) => ({ ...item, kind: "booked" as const })),
  ].sort((a, b) => a.start.localeCompare(b.start));
}

const entryFields = {
  id: spaceBlocks.id,
  start: spaceBlocks.startDate,
  end: spaceBlocks.endDate,
  expiresAt: spaceBlocks.expiresAt,
};

/** Herkese açık takvim (kim olduğu yok) ve izleyenin kendi etkin opsiyonları. */
export async function getPublicAvailability(
  spaceId: string,
  viewerId: string | null,
): Promise<{ busy: BusyRange[]; myOptions: CalendarEntry[] }> {
  const busy = await busyRanges(db, spaceId);
  const myOptions = viewerId
    ? await db
        .select(entryFields)
        .from(spaceBlocks)
        .where(
          and(
            eq(spaceBlocks.spaceId, spaceId),
            eq(spaceBlocks.kind, "option"),
            eq(spaceBlocks.createdBy, viewerId),
            notExpired,
          ),
        )
    : [];
  return { busy, myOptions };
}

/** Alan sahibinin takvimi: dolu günler, kendi blokeleri ve etkin opsiyonlar (kişisiz). */
export async function getOwnerCalendar(ownerId: string, spaceId: string) {
  if (!UUID_PATTERN.test(spaceId)) return null;
  const [space] = await db
    .select({ id: spaces.id, title: spaces.title })
    .from(spaces)
    .where(and(eq(spaces.id, spaceId), eq(spaces.ownerId, ownerId)));
  if (!space) return null;
  const entries = await db
    .select({ ...entryFields, kind: spaceBlocks.kind })
    .from(spaceBlocks)
    .where(and(eq(spaceBlocks.spaceId, spaceId), notExpired))
    .orderBy(asc(spaceBlocks.startDate));
  return {
    space,
    busy: await busyRanges(db, spaceId),
    blocks: entries.filter((entry) => entry.kind === "blocked"),
    options: entries.filter((entry) => entry.kind === "option"),
  };
}

// Drizzle sürücü hatasını sarar; PostgreSQL kodu `cause` zincirinde gelir. 23P01: EXCLUDE ihlali.
function isOverlapViolation(error: unknown): boolean {
  for (let current = error; typeof current === "object" && current !== null;) {
    if ("code" in current && current.code === "23P01") return true;
    current = "cause" in current ? current.cause : null;
  }
  return false;
}

async function writeRange(
  spaceId: string,
  rawRange: { start: string; end: string },
  // İşlem içinde alan kilitlendikten sonra çağrılır; yazmaya engel varsa sonucu döndürür.
  guard: (tx: Tx) => Promise<WriteResult | null>,
  values: { kind: "blocked" | "option"; createdBy: string },
): Promise<WriteResult> {
  const parsed = rangeSchema(todayInIstanbul()).safeParse(rawRange);
  if (!parsed.success)
    return { status: "invalid", errors: formErrors(parsed.error) };
  if (!UUID_PATTERN.test(spaceId)) return { status: "not_found" };
  const range = parsed.data;

  try {
    return await db.transaction(async (tx) => {
      const [locked] = await tx
        .select({ id: spaces.id })
        .from(spaces)
        .where(eq(spaces.id, spaceId))
        .for("update");
      if (!locked) return { status: "not_found" } as const;
      const blocked = await guard(tx);
      if (blocked) return blocked;

      // Süresi geçmiş opsiyonlar EXCLUDE kısıtında yer tutmasın.
      await tx
        .delete(spaceBlocks)
        .where(
          and(
            eq(spaceBlocks.spaceId, spaceId),
            eq(spaceBlocks.kind, "option"),
            sql`${spaceBlocks.expiresAt} <= now()`,
          ),
        );
      if ((await busyRanges(tx, spaceId, range)).length)
        return { status: "conflict" } as const;

      const expiresAt =
        values.kind === "option"
          ? new Date(Date.now() + OPTION_HOURS * 3_600_000)
          : null;
      const [row] = await tx
        .insert(spaceBlocks)
        .values({
          spaceId,
          startDate: range.start,
          endDate: range.end,
          expiresAt,
          ...values,
        })
        .returning({ id: spaceBlocks.id });
      if (!row) throw new Error("space_blocks insert returned no row");
      return { status: "saved", id: row.id, expiresAt } as const;
    });
  } catch (error) {
    if (isOverlapViolation(error)) return { status: "conflict" };
    throw error;
  }
}

/** Alan sahibi kendi alanında tarihleri bloke eder. */
export function addOwnerBlock(
  ownerId: string,
  spaceId: string,
  range: { start: string; end: string },
): Promise<WriteResult> {
  return writeRange(
    spaceId,
    range,
    async (tx) => {
      const [own] = await tx
        .select({ id: spaces.id })
        .from(spaces)
        .where(and(eq(spaces.id, spaceId), eq(spaces.ownerId, ownerId)));
      return own ? null : { status: "not_found" };
    },
    { kind: "blocked", createdBy: ownerId },
  );
}

/** Reklam veren yayındaki alana opsiyon koyar; alan başına tek etkin opsiyon. */
export function placeOption(
  userId: string,
  spaceId: string,
  range: { start: string; end: string },
): Promise<WriteResult> {
  return writeRange(
    spaceId,
    range,
    async (tx) => {
      const [space] = await tx
        .select({ id: spaces.id })
        .from(spaces)
        .where(and(eq(spaces.id, spaceId), eq(spaces.status, "active")));
      if (!space) return { status: "not_found" };
      const [existing] = await tx
        .select({ id: spaceBlocks.id })
        .from(spaceBlocks)
        .where(
          and(
            eq(spaceBlocks.spaceId, spaceId),
            eq(spaceBlocks.kind, "option"),
            eq(spaceBlocks.createdBy, userId),
            notExpired,
          ),
        );
      return existing
        ? {
            status: "invalid",
            errors: { form: "Bu alanda zaten bir opsiyonun var." },
          }
        : null;
    },
    { kind: "option", createdBy: userId },
  );
}

/** Alan sahibi kendi alanındaki blokeyi kaldırır. */
export async function removeOwnerBlock(
  ownerId: string,
  blockId: string,
): Promise<"removed" | "not_found"> {
  if (!UUID_PATTERN.test(blockId)) return "not_found";
  const removed = await db
    .delete(spaceBlocks)
    .where(
      and(
        eq(spaceBlocks.id, blockId),
        eq(spaceBlocks.kind, "blocked"),
        sql`${spaceBlocks.spaceId} in (select ${spaces.id} from ${spaces} where ${spaces.ownerId} = ${ownerId})`,
      ),
    )
    .returning({ id: spaceBlocks.id });
  return removed.length ? "removed" : "not_found";
}

/** Reklam veren kendi opsiyonunu kaldırır. */
export async function cancelOption(
  userId: string,
  optionId: string,
): Promise<"removed" | "not_found"> {
  if (!UUID_PATTERN.test(optionId)) return "not_found";
  const removed = await db
    .delete(spaceBlocks)
    .where(
      and(
        eq(spaceBlocks.id, optionId),
        eq(spaceBlocks.kind, "option"),
        eq(spaceBlocks.createdBy, userId),
      ),
    )
    .returning({ id: spaceBlocks.id });
  return removed.length ? "removed" : "not_found";
}
