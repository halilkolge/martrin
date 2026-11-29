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

  return {
    title: `${result.influencer.displayName} (@${result.influencer.handle}) | Martrin`,
    description: result.influencer.bio.slice(0, 155),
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
