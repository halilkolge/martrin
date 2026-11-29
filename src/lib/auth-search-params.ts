export type AuthPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/** Sorgu parametresinin ilk değerini döndürür; dizi ya da boşsa `undefined`. */
export function authSearchParam(
  params: Record<string, string | string[] | undefined>,
  key: string,
): string | undefined {
  const value = params[key];
  const first = Array.isArray(value) ? value[0] : value;
  return first || undefined;
}
