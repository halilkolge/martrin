import { timingSafeEqual } from "node:crypto";

import { NextResponse, type NextRequest } from "next/server";

import { siteUrl } from "@/lib/site-url";
import { getCurrentUser } from "@/server/auth/session";
import { connectAccount } from "@/server/social/connections";
import {
  SocialApiError,
  STATE_COOKIE,
  isSocialProvider,
  redirectUri,
} from "@/server/social/providers";

const RESULT = {
  connected: "baglandi",
  no_profile: "profil-yok",
  taken: "alinmis",
  disabled: "hata",
} as const;

function sameText(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

/** Platformdan dönüş (#21): durumu doğrular, kodu anahtarla değiştirir, hesabı bağlar. */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ platform: string }> },
) {
  const { platform } = await params;
  if (!isSocialProvider(platform))
    return new NextResponse(null, { status: 404 });

  const back = (result: string) => {
    const response = NextResponse.redirect(
      `${siteUrl()}/panel/satici/profil?sosyal=${result}`,
    );
    response.cookies.delete({ name: STATE_COOKIE, path: "/api/sosyal" });
    return response;
  };

  const query = request.nextUrl.searchParams;
  const state = query.get("state") ?? "";
  const cookie = request.cookies.get(STATE_COOKIE)?.value ?? "";
  if (!state || !sameText(cookie, `${platform}.${state}`)) return back("hata");
  const code = query.get("code");
  if (!code) return back("iptal");

  const user = await getCurrentUser();
  if (!user || user.role !== "influencer") return back("hata");

  try {
    return back(
      RESULT[
        await connectAccount(user.id, platform, code, redirectUri(platform))
      ],
    );
  } catch (error) {
    // Ham yanıt ve anahtar günlüğe yazılmaz; yalnız hata türü.
    console.error(
      `Sosyal bağlantı başarısız (${platform}):`,
      error instanceof SocialApiError ? error.message : "beklenmeyen hata",
    );
    return back("hata");
  }
}
