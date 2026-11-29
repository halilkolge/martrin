/**
 * Girişten sonra gidilecek adresi doğrular. Yalnız site içi yollar kabul edilir;
 * dış adres, protokolsüz adres (`//`) ya da ters bölü hilesi (`/\`) `/`'a döner.
 */
export function safeNext(value: string | null | undefined): string {
  if (!value || !value.startsWith("/")) return "/";
  if (value.startsWith("//") || value.startsWith("/\\")) return "/";
  // Kontrol karakteri içeren yollar tarayıcıda beklenmedik biçimde yorumlanabilir.
  if (/[\u0000-\u001f\u007f]/.test(value)) return "/";
  return value;
}
