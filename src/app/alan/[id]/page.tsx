import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { SpaceDetailContent } from "@/components/spaces/space-detail-content";
import { getSpaceById, UUID_PATTERN } from "@/server/spaces/get-by-id";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ id: string }>;
};

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { id } = await params;
  if (!UUID_PATTERN.test(id)) return { title: "Reklam alanı" };

  const space = await getSpaceById(id);
  return space
    ? { title: space.title, description: `${space.city} · ${space.district}` }
    : { title: "Reklam alanı" };
}

export default async function SpaceDetailPage({ params }: PageProps) {
  const { id } = await params;
  if (!UUID_PATTERN.test(id)) notFound();

  const space = await getSpaceById(id);
  if (!space) notFound();

  return <SpaceDetailContent space={space} />;
}
