/** Sitenin kök adresi (sondaki eğik çizgi olmadan); mutlak URL'ler, kanonik adresler ve site haritası için. */
export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(
    /\/+$/,
    "",
  );
}
