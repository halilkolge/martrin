import { and, count, desc, eq, gte, inArray } from "drizzle-orm";

import { db } from "@/db/client";
import { briefApplications, briefs } from "@/db/schema/briefs";
import { users } from "@/db/schema/users";
import {
  applicationFormSchema,
  briefFormSchema,
  type ApplicationFormInput,
  type BriefChannel,
  type BriefFormInput,
} from "@/lib/brief-form";
import { formErrors } from "@/lib/influencer-profile-form";
import { UUID_PATTERN } from "@/server/spaces/get-by-id";

// İlan ve başvuru (#34). Rol ve sahiplik burada denetlenir; arayüzdeki gizleme yalnız kolaylıktır.

type Viewer = { id: string; role: string };
type ApplicationStatus = (typeof briefApplications.status.enumValues)[number];

export const BRIEF_AUTHORS = ["advertiser", "agency"] as const;
export const BRIEF_APPLICANTS = ["influencer", "space_owner"] as const;
const isAuthor = (role: string) =>
  (BRIEF_AUTHORS as readonly string[]).includes(role);
const isApplicant = (role: string) =>
  (BRIEF_APPLICANTS as readonly string[]).includes(role);

export type BriefSummary = {
  id: string;
  title: string;
  brand: string;
  city: string;
  channels: BriefChannel[];
  budgetMinKurus: number;
  budgetMaxKurus: number;
  deadline: string;
  applications: number;
};

const summaryColumns = {
  id: briefs.id,
  title: briefs.title,
  brand: users.displayName,
  city: briefs.city,
  channels: briefs.channels,
  budgetMinKurus: briefs.budgetMinKurus,
  budgetMaxKurus: briefs.budgetMaxKurus,
  deadline: briefs.deadline,
  applications: count(briefApplications.id),
};

/** Son günü geçmemiş ilanlar, en yeni önce. */
export async function listOpenBriefs(today: string): Promise<BriefSummary[]> {
  // shortcut: sayfalama yok, en yeni 50 ilan; ilan sayısı artınca #26'daki sayfalama kalıbı eklenir.
  const rows = await db
    .select(summaryColumns)
    .from(briefs)
    .innerJoin(users, eq(users.id, briefs.advertiserId))
    .leftJoin(briefApplications, eq(briefApplications.briefId, briefs.id))
    .where(gte(briefs.deadline, today))
    .groupBy(briefs.id, users.displayName)
    .orderBy(desc(briefs.createdAt))
    .limit(50);
  return rows as BriefSummary[];
}

export type ApplicationView = {
  id: string;
  sellerName: string;
  priceKurus: number;
  message: string;
  status: ApplicationStatus;
};

export type BriefView = {
  brief: BriefSummary & { description: string };
  open: boolean;
  isOwner: boolean;
  canApply: boolean;
  /** Yalnız ilan sahibine. */
  applications: ApplicationView[];
  /** Başvuran satıcının kendi başvurusu. */
  mine: ApplicationView | null;
};

export async function getBriefView(
  briefId: string,
  viewer: Viewer | null,
  today: string,
): Promise<BriefView | null> {
  if (!UUID_PATTERN.test(briefId)) return null;
  const [row] = await db
    .select({
      ...summaryColumns,
      description: briefs.description,
      advertiserId: briefs.advertiserId,
    })
    .from(briefs)
    .innerJoin(users, eq(users.id, briefs.advertiserId))
    .leftJoin(briefApplications, eq(briefApplications.briefId, briefs.id))
    .where(eq(briefs.id, briefId))
    .groupBy(briefs.id, users.displayName);
  if (!row) return null;
  const { advertiserId, ...brief } = row;
  const isOwner = viewer?.id === advertiserId;
  const open = brief.deadline >= today;

  const views: ApplicationView[] = viewer
    ? await db
        .select({
          id: briefApplications.id,
          sellerName: users.displayName,
          priceKurus: briefApplications.priceKurus,
          message: briefApplications.message,
          status: briefApplications.status,
        })
        .from(briefApplications)
        .innerJoin(users, eq(users.id, briefApplications.sellerId))
        .where(
          isOwner
            ? eq(briefApplications.briefId, briefId)
            : and(
                eq(briefApplications.briefId, briefId),
                eq(briefApplications.sellerId, viewer.id),
              ),
        )
        .orderBy(briefApplications.createdAt)
    : [];
  const mine = isOwner ? null : (views[0] ?? null);

  return {
    brief: brief as BriefView["brief"],
    open,
    isOwner,
    canApply: Boolean(
      viewer && open && !isOwner && !mine && isApplicant(viewer.role),
    ),
    applications: isOwner ? views : [],
    mine,
  };
}

export type SaveResult =
  | { status: "saved"; id: string }
  | { status: "invalid"; errors: Record<string, string> }
  | { status: "forbidden" | "not_found" };

export async function createBrief(
  viewer: Viewer,
  input: BriefFormInput,
  today: string,
): Promise<SaveResult> {
  if (!isAuthor(viewer.role)) return { status: "forbidden" };
  const parsed = briefFormSchema(today).safeParse(input);
  if (!parsed.success)
    return { status: "invalid", errors: formErrors(parsed.error) };
  const [row] = await db
    .insert(briefs)
    .values({ ...parsed.data, advertiserId: viewer.id })
    .returning({ id: briefs.id });
  if (!row) throw new Error("İlan kaydedilemedi.");
  return { status: "saved", id: row.id };
}

export async function applyToBrief(
  viewer: Viewer,
  briefId: string,
  input: ApplicationFormInput,
  today: string,
): Promise<SaveResult> {
  if (!isApplicant(viewer.role)) return { status: "forbidden" };
  if (!UUID_PATTERN.test(briefId)) return { status: "not_found" };
  const [brief] = await db
    .select({ advertiserId: briefs.advertiserId, deadline: briefs.deadline })
    .from(briefs)
    .where(eq(briefs.id, briefId));
  if (!brief || brief.advertiserId === viewer.id)
    return { status: "not_found" };
  if (brief.deadline < today)
    return {
      status: "invalid",
      errors: { form: "Bu ilanın son günü geçti, başvuru alınmıyor." },
    };
  const parsed = applicationFormSchema.safeParse(input);
  if (!parsed.success)
    return { status: "invalid", errors: formErrors(parsed.error) };
  const [row] = await db
    .insert(briefApplications)
    .values({ ...parsed.data, briefId, sellerId: viewer.id })
    .onConflictDoNothing()
    .returning({ id: briefApplications.id });
  if (!row)
    return { status: "invalid", errors: { form: "Bu ilana zaten başvurdun." } };
  return { status: "saved", id: row.id };
}

/** Yalnız ilan sahibi, yalnız bekleyen başvuruya karar verir. */
export async function decideApplication(
  ownerId: string,
  applicationId: string,
  decision: "accept" | "reject",
): Promise<"done" | "not_found"> {
  if (!UUID_PATTERN.test(applicationId)) return "not_found";
  const owned = db
    .select({ id: briefs.id })
    .from(briefs)
    .where(eq(briefs.advertiserId, ownerId));
  const updated = await db
    .update(briefApplications)
    .set({ status: decision === "accept" ? "accepted" : "rejected" })
    .where(
      and(
        eq(briefApplications.id, applicationId),
        eq(briefApplications.status, "pending"),
        inArray(briefApplications.briefId, owned),
      ),
    )
    .returning({ id: briefApplications.id });
  return updated.length ? "done" : "not_found";
}
