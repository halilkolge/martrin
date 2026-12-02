import { NextResponse, type NextRequest } from "next/server";

import { MAX_PROOF_BYTES } from "@/lib/follower-proof";
import { getCurrentUser } from "@/server/auth/session";
import { saveProof } from "@/server/influencers/follower-proofs";

/** Takipçi kanıtı yükleme (#138): multipart, alanlar `platform` ve `file`. */
export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user)
    return NextResponse.json(
      { error: "Devam etmek için giriş yap." },
      { status: 401 },
    );
  // Gövde okunmadan önce kaba sınır: dosya + form alanları için 1 MB pay.
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_PROOF_BYTES + 1024 * 1024)
    return NextResponse.json(
      { error: "Dosya en fazla 5 MB olabilir." },
      { status: 413 },
    );
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Dosya okunamadı." }, { status: 400 });
  }
  const file = form.get("file");
  if (!(file instanceof File))
    return NextResponse.json(
      { error: "Bir ekran görüntüsü seç." },
      { status: 400 },
    );
  const result = await saveProof(
    user,
    String(form.get("platform") ?? ""),
    Buffer.from(await file.arrayBuffer()),
  );
  if ("error" in result)
    return NextResponse.json({ error: result.error }, { status: 400 });
  return NextResponse.json({ id: result.id });
}
