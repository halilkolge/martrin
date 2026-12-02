import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError } from "better-auth/api";
import { eq } from "drizzle-orm";
import { nextCookies } from "better-auth/next-js";

import { db } from "@/db/client";
import * as schema from "@/db/schema";
import { users } from "@/db/schema/users";
import {
  accountTypeSchema,
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
} from "@/lib/auth-schemas";
import { logger } from "@/lib/logger";

/** Martrin kimlik doğrulaması (#10a): e-posta + şifre, oturum, hız sınırı. */
export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: "pg", schema, usePlural: true }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: MIN_PASSWORD_LENGTH,
    maxPasswordLength: MAX_PASSWORD_LENGTH,
    autoSignIn: true,
    requireEmailVerification: false,
    revokeSessionsOnPasswordReset: true,
    // shortcut: e-posta servisi yok; bağlantı yalnız geliştirmede loglanır, #100'de gerçek gönderim gelir.
    sendResetPassword: async ({ url }) => {
      if (process.env.NODE_ENV === "production") {
        logger.warn("Şifre sıfırlama e-postası gönderilemedi: servis yok.");
        return;
      }
      logger.info("Şifre sıfırlama bağlantısı (yalnız geliştirme)", { url });
    },
  },
  user: {
    fields: { name: "displayName" },
    additionalFields: {
      // Rol istemciden alınmaz; her yeni hesap reklam veren olarak açılır (#11 rolleri yönetir).
      role: { type: "string", input: false, defaultValue: "advertiser" },
    },
  },
  databaseHooks: {
    session: {
      create: {
        // Yöneticinin askıya aldığı hesap oturum açamaz (#135); şifre doğrulandıktan sonra çalışır.
        before: async (session) => {
          const [user] = await db
            .select({ suspendedAt: users.suspendedAt })
            .from(users)
            .where(eq(users.id, session.userId));
          if (user?.suspendedAt)
            throw new APIError("FORBIDDEN", {
              code: "ACCOUNT_SUSPENDED",
              message: "Hesap askıya alındı.",
            });
        },
      },
    },
    user: {
      create: {
        // Rol istemciden yazılamaz (input: false); yalnız kayıt isteğinde ve yalnız izinli
        // üç hesap türünden biriyle belirlenir. Diğer her durum reklam veren olur (#125).
        before: async (user, ctx) => {
          const type =
            ctx?.path === "/sign-up/email"
              ? accountTypeSchema.safeParse(ctx.body?.accountType)
              : null;
          return {
            data: { ...user, role: type?.success ? type.data : "advertiser" },
          };
        },
      },
    },
  },
  session: { expiresIn: 60 * 60 * 24 * 30 },
  // shortcut: IP, istemcinin değiştirebildiği x-forwarded-for'dan okunuyor; başlık değiştirilerek
  // hız sınırı atlatılabilir. Barındırma seçilince güvenilir başlık/proxy ayarlanmalı (canlı öncesi şart, #101).
  rateLimit: {
    enabled: true,
    storage: "database",
    customRules: {
      "/sign-in/email": { window: 60, max: 5 },
      "/request-password-reset": { window: 300, max: 3 },
    },
  },
  advanced: { database: { generateId: "uuid" } },
  plugins: [nextCookies()],
});
