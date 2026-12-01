import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ProfileForm } from "@/components/seller/profile-form";
import { requireRole } from "@/server/auth/session";
import { getOwnProfile } from "@/server/influencers/owner";

export const metadata: Metadata = {
  title: "Profilim | Martrin",
  robots: { index: false },
};

export default async function ProfilePage() {
  const user = await requireRole("/panel/satici/profil");
  if (user.role !== "influencer") notFound();
  const profile = await getOwnProfile(user.id);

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
      <ProfileForm profile={profile} />
    </div>
  );
}
