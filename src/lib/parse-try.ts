// "1.490", "1490", "1.490,50", "₺78.000" gibi Türkçe yazımlar. Binlik ayırıcı nokta, kuruş ayırıcı virgül.
const GROUPED = /^\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?$/;
const PLAIN = /^\d+(?:,\d{1,2})?$/;

/**
 * Kullanıcının yazdığı TL tutarını kuruş cinsinden tamsayıya çevirir.
 * Geçersiz, negatif ya da güvenli tamsayı sınırını aşan girdide `null` döner.
 * Örnek: "1.490" → 149000, "1490,5" → 149050, "₺78.000" → 7800000.
 */
export function parseTRY(value: string): number | null {
  const text = value.replace(/₺/g, "").replace(/\s/g, "");
  if (!GROUPED.test(text) && !PLAIN.test(text)) return null;
  const [lira = "", kurus = ""] = text.replace(/\./g, "").split(",");
  const result = Number(lira) * 100 + Number(kurus.padEnd(2, "0"));
  return Number.isSafeInteger(result) ? result : null;
}
