import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

// Sosyal medya erişim anahtarları veritabanında AES-256-GCM ile şifreli durur (#21).
// Anahtar: SOCIAL_TOKEN_KEY, 32 baytın base64 hâli (openssl rand -base64 32).

const PREFIX = "v1";

/** Ortamdaki 32 baytlık anahtar (base64); yoksa ya da boyu yanlışsa null (özellik kapalı). */
export function keyFromEnv(name: string): Buffer | null {
  const raw = process.env[name];
  if (!raw) return null;
  const key = Buffer.from(raw, "base64");
  return key.length === 32 ? key : null;
}

/** Sosyal medya anahtarlarının şifreleme anahtarı. IBAN ayrı anahtar kullanır (#141). */
export function tokenKey(): Buffer | null {
  return keyFromEnv("SOCIAL_TOKEN_KEY");
}

function requireKey(key: Buffer | null): Buffer {
  if (!key) throw new Error("SOCIAL_TOKEN_KEY eksik ya da 32 bayt değil.");
  return key;
}

export function encryptToken(plain: string, key = tokenKey()): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", requireKey(key), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return [PREFIX, iv, cipher.getAuthTag(), data]
    .map((part) => (typeof part === "string" ? part : part.toString("base64")))
    .join(":");
}

/** Şifreyi çözer; değiştirilmiş ya da başka anahtarla şifrelenmiş veride hata atar. */
export function decryptToken(sealed: string, key = tokenKey()): string {
  const [prefix, iv, tag, data] = sealed.split(":");
  if (prefix !== PREFIX || !iv || !tag || !data)
    throw new Error("Şifreli anahtar biçimi tanınmadı.");
  const decipher = createDecipheriv(
    "aes-256-gcm",
    requireKey(key),
    Buffer.from(iv, "base64"),
  );
  decipher.setAuthTag(Buffer.from(tag, "base64"));
  return Buffer.concat([
    decipher.update(Buffer.from(data, "base64")),
    decipher.final(),
  ]).toString("utf8");
}
