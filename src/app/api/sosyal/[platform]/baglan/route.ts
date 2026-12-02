import { randomBytes } from "node:crypto";

import { NextResponse, type NextRequest } from "next/server";

import { siteUrl } from "@/lib/site-url";
import { getCurrentUser } from "@/server/auth/session";
import {
  PROVIDERS,
  STATE_COOKIE,
  credentials,
  isSocialProvider,
  redirectUri,
} from "@/server/social/providers";

/** Influencer'ı platformun yetki ekranına gönderir (#21); CSRF için tek kullanımlık durum çerezi. */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ platform: string }> },
) {
  const { platform } = await params;
  const creds = isSocialProvider(platform) ? credentials(platform) : null;
  if (!isSocialProvider(platform) || !creds)
    return new NextResponse(null, { status: 404 });

  const user = await getCurrentUser();
  if (!user)
    return NextResponse.redirect(
      `${siteUrl()}/giris?next=${encodeURIComponent("/panel/satici/profil")}`,
    );
  if (user.role !== "influencer")
    return new NextResponse(null, { status: 403 });

  const state = randomBytes(24).toString("base64url");
  const response = NextResponse.redirect(
    PROVIDERS[platform].authorizeUrl(creds, redirectUri(platform), state),
  );
  response.cookies.set(STATE_COOKIE, `${platform}.${state}`, {
    httpOnly: true,
    // Platformdan dönüş üst düzey GET'tir; lax çerez gönderilir.
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/api/sosyal",
    maxAge: 600,
  });
  return response;
}
