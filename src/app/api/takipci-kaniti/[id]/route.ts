import { NextResponse, type NextRequest } from "next/server";

import { getCurrentUser } from "@/server/auth/session";
import { readProof } from "@/server/influencers/follower-proofs";

/** Takipçi kanıtını yalnız sahibine ve yöneticiye sunar (#138); diğerlerine 404. */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const proof = await readProof(await getCurrentUser(), (await params).id);
  if (!proof) return new NextResponse("Bulunamadı.", { status: 404 });
  return new NextResponse(new Uint8Array(proof.data), {
    headers: {
      "Content-Type": proof.contentType,
      "Content-Disposition": "inline",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
