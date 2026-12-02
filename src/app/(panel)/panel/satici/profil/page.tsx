import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { FollowerProofs } from "@/components/seller/follower-proofs";
import { ProfileForm } from "@/components/seller/profile-form";
import { SocialConnections } from "@/components/seller/social-connections";
import { requireRole } from "@/server/auth/session";
import {
  listProofs,
  proofPlatforms,
} from "@/server/influencers/follower-proofs";
import { getOwnProfile } from "@/server/influencers/owner";
import { listConnections } from "@/server/social/connections";
import { enabledProviders } from "@/server/social/providers";

export const metadata: Metadata = {
  title: "Profilim | Martrin",
  robots: { index: false },
};

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function ProfilePage({ searchParams }: PageProps) {
  const user = await requireRole("/panel/satici/profil");
  if (user.role !== "influencer") notFound();
  const profile = await getOwnProfile(user.id);
  const enabled = enabledProviders();
  const connections = enabled.length ? await listConnections(user.id) : [];
  const result = (await searchParams).sosyal;
  const [proofTargets, proofs] = await Promise.all([
    proofPlatforms(user.id),
    listProofs([user.id]),
  ]);

  return (
    <div className="mx-auto grid w-full max-w-3xl gap-6 px-4 py-8 sm:px-8">
      <nav aria-label="Konum" className="text-[14px] text-muted">
        <Link href="/panel/satici" className="underline">
          Satıcı paneli
        </Link>
      </nav>
      <h1 className="font-display text-[28px] font-semibold leading-tight tracking-tight md:text-[34px]">
        {profile ? "Profili düzenle" : "Profil oluştur"}
      </h1>
      {profile ? null : (
        <p className="-mt-3 text-muted">
          Hoş geldin! Reklam alacağın platformları (Instagram, TikTok, YouTube…)
          aşağıdaki Platformlar bölümünden seç, profil bağlantını ve takipçi
          sayını yaz.{" "}
          {enabled.length
            ? "Hesabını Hesap doğrulama bölümünden bağlarsan kullanıcı adın ve takipçi sayın otomatik gelir, profilin onay beklemeden yayına çıkar. Bağlamazsan yönetici onayından sonra vitrinde görünür."
            : "Profilin yönetici onayından sonra vitrinde görünür."}
        </p>
      )}
      <SocialConnections
        enabled={enabled}
        connections={connections}
        result={typeof result === "string" ? result : undefined}
      />
      <ProfileForm profile={profile} connections={connections} />
      <FollowerProofs platforms={proofTargets} proofs={proofs} />
    </div>
  );
}
