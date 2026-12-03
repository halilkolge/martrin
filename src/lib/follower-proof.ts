// Takipçi beyanı ekran görüntüsü kuralları (#138).

export const MAX_PROOF_BYTES = 5 * 1024 * 1024;

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const JPEG = [0xff, 0xd8, 0xff];

/** Dosya türünü ilk baytlarından tanır; tarayıcının bildirdiği türe güvenilmez. */
export function detectImage(
  bytes: Uint8Array,
): "image/png" | "image/jpeg" | null {
  const starts = (magic: number[]) =>
    magic.every((byte, i) => bytes[i] === byte);
  if (starts(PNG)) return "image/png";
  if (starts(JPEG)) return "image/jpeg";
  return null;
}

export type ProofCheck =
  | { ok: true; contentType: "image/png" | "image/jpeg" }
  | { ok: false; error: string };

export function checkProof(bytes: Uint8Array): ProofCheck {
  if (!bytes.length) return { ok: false, error: "Bir ekran görüntüsü seç." };
  if (bytes.length > MAX_PROOF_BYTES)
    return { ok: false, error: "Dosya en fazla 5 MB olabilir." };
  const contentType = detectImage(bytes);
  if (!contentType)
    return {
      ok: false,
      error: "Yalnız PNG ya da JPEG görüntü yükleyebilirsin.",
    };
  return { ok: true, contentType };
}
