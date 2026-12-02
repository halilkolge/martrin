import { createHash, timingSafeEqual } from "node:crypto";

import { NextResponse, type NextRequest } from "next/server";

import { syncDueConnections } from "@/server/social/connections";

function digest(value: string) {
  return createHash("sha256").update(value).digest();
}

/**
 * Günlük takipçi güncellemesi (#21). Barındırmadaki zamanlayıcı günde bir çağırır:
 * `Authorization: Bearer <CRON_SECRET>`. CRON_SECRET yoksa uç kapalıdır (404).
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return new NextResponse(null, { status: 404 });
  const given = request.headers.get("authorization") ?? "";
  if (!timingSafeEqual(digest(given), digest(`Bearer ${secret}`)))
    return new NextResponse(null, { status: 401 });
  return NextResponse.json(await syncDueConnections());
}
