import Image from "next/image";
import Link from "next/link";

import { Verified } from "@/components/icons";
import { InfluencerCard } from "@/components/influencers/influencer-card";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { formatTRY } from "@/lib/format-try";
import type {
  InfluencerDetail as InfluencerDetailData,
  SimilarInfluencer,
} from "@/server/influencers/get-by-handle";
import { InfluencerGallery } from "./influencer-gallery";
import { InfluencerDetailTabs } from "./influencer-detail-tabs";

const PLATFORM_LABELS = {
  instagram: "Instagram",
  tiktok: "TikTok",
  youtube: "YouTube",
  x: "X",
  linkedin: "LinkedIn",
  twitch: "Twitch",
  kick: "Kick",
} as const;

function compactCount(value: number): string {
  return new Intl.NumberFormat("tr-TR", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

export function InfluencerDetail({
  influencer,
  similar,
}: {
  influencer: InfluencerDetailData;
  similar: SimilarInfluencer[];
}) {
  const totalFollowers = influencer.platforms.reduce(
    (total, platform) => total + platform.followers,
    0,
  );
  const avatarUrl = influencer.avatarUrl;

  return (
    <div className="mx-auto grid min-w-0 max-w-[1440px] gap-8 px-4 py-8 sm:px-8 lg:px-12">
      <nav aria-label="Sayfa yolu" className="text-sm text-muted">
        <Link className="underline" href="/influencerlar">
          Influencer&apos;lar
        </Link>{" "}
        / {influencer.niche}
      </nav>
      <div className="grid min-w-0 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="grid min-w-0 gap-6">
          <Card
            tone="ink"
            className="relative grid min-h-[500px] content-end overflow-hidden"
            style={{ padding: "1.5rem" }}
          >
            {avatarUrl ? (
              <Image
                unoptimized
                src={avatarUrl}
                alt={influencer.displayName}
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 70vw"
                className="object-cover opacity-60"
              />
            ) : null}
            <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/30 to-transparent" />
            <div className="relative z-10 grid gap-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <h1 className="font-display text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
                  {influencer.displayName}
                </h1>
                <Chip disabled>{influencer.niche}</Chip>
              </div>
              <p className="text-white/75">
                @{influencer.handle} · {influencer.city}
              </p>
              <p className="max-w-2xl text-[15px] text-white/90">
                {influencer.bio}
              </p>
              <div className="flex flex-wrap gap-2">
                {influencer.skills.map((skill) => (
                  <Chip key={skill} disabled>
                    {skill}
                  </Chip>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <div>
                  <p className="font-display text-2xl font-semibold tabular-nums">
                    {compactCount(totalFollowers)}
                  </p>
                  <p className="text-sm text-white/65">Takipçi</p>
                </div>
                <div>
                  <p className="font-display text-2xl font-semibold tabular-nums">
                    {influencer.packages.length}
                  </p>
                  <p className="text-sm text-white/65">Paketler</p>
                </div>
                <div className="col-span-2 flex items-center gap-2 sm:col-span-1">
                  {influencer.verified ? <Verified /> : null}
                  {influencer.verified ? (
                    <span className="text-sm text-white/80">
                      İstatistikler kontrol edildi
                    </span>
                  ) : null}
                </div>
              </div>
            </div>
          </Card>

          <section
            aria-label="Platformlar"
            className="grid gap-3 sm:grid-cols-2"
          >
            {influencer.platforms.map((platform) => (
              <Card key={platform.platform} className="grid gap-1">
                <a
                  href={platform.url}
                  target="_blank"
                  rel="noreferrer"
                  className="font-display text-sm font-bold underline"
                >
                  {PLATFORM_LABELS[platform.platform]}
                </a>
                <p className="font-display text-3xl font-semibold tabular-nums">
                  {compactCount(platform.followers)}
                </p>
              </Card>
            ))}
          </section>

          <InfluencerGallery avatarUrl={avatarUrl} />
          <InfluencerDetailTabs packages={influencer.packages} />
        </div>

        <aside className="grid h-fit gap-4 lg:sticky lg:top-24">
          <Card className="grid gap-4 ring-2 ring-ink">
            <h2 className="font-display text-lg font-medium">Paketler</h2>
            {influencer.packages.map((item) => (
              <div
                key={item.id}
                className="grid gap-1 rounded-2xl border border-line p-3"
              >
                <div className="flex flex-wrap justify-between gap-2">
                  <b>{item.title}</b>
                  <span className="font-display font-semibold tabular-nums">
                    {formatTRY(item.priceKurus)}
                  </span>
                </div>
                <p className="text-sm text-muted">
                  {item.description} · {item.deliveryDays} günde teslim
                </p>
              </div>
            ))}
            <Button
              href={`/giris?next=${encodeURIComponent(`/influencer/${influencer.handle}`)}`}
              className="w-full"
            >
              Teklif al
            </Button>
          </Card>
        </aside>
      </div>

      <section className="grid min-w-0 gap-4" aria-labelledby="similar-title">
        <h2 id="similar-title" className="font-display text-2xl font-semibold">
          Benzer influencer&apos;lar
        </h2>
        {similar.length ? (
          <div className="grid min-w-0 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {similar.map((item) => (
              <InfluencerCard key={item.id} influencer={item} />
            ))}
          </div>
        ) : (
          <Card tone="paper">Benzer influencer yok</Card>
        )}
      </section>
    </div>
  );
}
