import Image from "next/image";

export function InfluencerGallery({ avatarUrl }: { avatarUrl: string | null }) {
  if (!avatarUrl) return null;

  return (
    <section className="grid gap-3">
      <h2 className="font-display text-xl font-medium">Örnek içerikler</h2>
      <div className="grid grid-cols-3 gap-2">
        {[0, 1, 2].map((index) => (
          <div
            key={index}
            className="relative aspect-[9/16] overflow-hidden rounded-2xl"
          >
            <Image
              unoptimized
              src={avatarUrl}
              alt="İçerik örneği"
              fill
              sizes="(max-width: 640px) 30vw, 20vw"
              className="object-cover"
            />
          </div>
        ))}
      </div>
    </section>
  );
}
