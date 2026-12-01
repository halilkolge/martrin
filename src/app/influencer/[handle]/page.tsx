import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";

import { InfluencerDetail } from "@/components/influencers/detail/influencer-detail";
import { getInfluencerByHandle } from "@/server/influencers/get-by-handle";

// generateMetadata ve sayfa aynı istekte çalışır; sorgu bir kez çalışsın (#99).
const getInfluencer = cache(getInfluencerByHandle);

type PageProps = {
  params: Promise<{ handle: string }>;
};

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { handle } = await params;
  const result = await getInfluencer(handle);
  if (!result) return {};

  const title = `${result.influencer.displayName} (@${result.influencer.handle}) | Martrin`;
  const description = result.influencer.bio.slice(0, 155);
  return {
    title,
    description,
    alternates: { canonical: `/influencer/${result.influencer.handle}` },
    openGraph: {
      title,
      description,
      type: "profile",
      ...(result.influencer.avatarUrl
        ? { images: [result.influencer.avatarUrl] }
        : {}),
    },
  };
}

export default async function InfluencerDetailPage({ params }: PageProps) {
  const { handle } = await params;
  const result = await getInfluencer(handle);
  if (!result) notFound();

  return (
    <InfluencerDetail influencer={result.influencer} similar={result.similar} />
  );
}
