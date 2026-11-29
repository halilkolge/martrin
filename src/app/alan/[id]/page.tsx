import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";

import { SpaceDetailContent } from "@/components/spaces/space-detail-content";
import { getSpaceById, UUID_PATTERN } from "@/server/spaces/get-by-id";

export const dynamic = "force-dynamic";

// generateMetadata ve sayfa aynı istekte çalışır; sorgu bir kez çalışsın (#99).
const getSpace = cache(getSpaceById);

type PageProps = {
  params: Promise<{ id: string }>;
};

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { id } = await params;
  if (!UUID_PATTERN.test(id)) return { title: "Reklam alanı" };

  const space = await getSpace(id);
  if (!space) return { title: "Reklam alanı" };
  const description = `${space.city} · ${space.district}`;
  return {
    title: space.title,
    description,
    alternates: { canonical: `/alan/${space.id}` },
    openGraph: {
      title: space.title,
      description,
      ...(space.photoUrl ? { images: [space.photoUrl] } : {}),
    },
  };
}

export default async function SpaceDetailPage({ params }: PageProps) {
  const { id } = await params;
  if (!UUID_PATTERN.test(id)) notFound();

  const space = await getSpace(id);
  if (!space) notFound();

  return <SpaceDetailContent space={space} />;
}
