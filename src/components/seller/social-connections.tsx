import { removeSocialAction } from "@/app/(panel)/panel/satici/profil/actions";
import { FormMessage } from "@/components/auth/auth-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { ConnectionView } from "@/server/social/connections";
import { PROVIDERS, type SocialProvider } from "@/server/social/providers";

const RESULTS: Record<string, { tone: "error" | "success"; text: string }> = {
  baglandi: {
    tone: "success",
    text: "Hesabın bağlandı, takipçi sayın doğrulandı.",
  },
  iptal: {
    tone: "error",
    text: "Bağlantı iptal edildi. İstersen yeniden dene.",
  },
  "profil-yok": {
    tone: "error",
    text: "Hesap bağlamadan önce profilini kaydet.",
  },
  alinmis: {
    tone: "error",
    text: "Bu hesap başka bir Martrin profiline bağlı. Sorun varsa bize yaz.",
  },
  hata: { tone: "error", text: "Hesap bağlanamadı. Biraz sonra tekrar dene." },
};

const moment = new Intl.DateTimeFormat("tr-TR", {
  day: "numeric",
  month: "long",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Istanbul",
});

/**
 * Sosyal hesap doğrulama (#21): platform hesabını OAuth ile bağlar, takipçi sayısı her gün
 * güncellenir. Yalnız ortamda kimlik bilgisi olan platformlar görünür; hiçbiri yoksa bölüm yok.
 */
export function SocialConnections({
  enabled,
  connections,
  result,
}: {
  enabled: SocialProvider[];
  connections: ConnectionView[];
  result?: string;
}) {
  if (!enabled.length) return null;
  const message = result ? RESULTS[result] : undefined;

  return (
    <Card tone="white" className="grid gap-4">
      <div className="grid gap-1">
        <h2 className="font-display text-[20px] font-medium">
          Hesap doğrulama
        </h2>
        <p className="text-[14px] text-muted">
          Hesabını bağla, takipçi sayın platformdan okunsun ve her gün
          güncellensin. Yalnız herkese açık profil bilgilerin okunur.
        </p>
      </div>
      {message ? (
        <FormMessage tone={message.tone}>{message.text}</FormMessage>
      ) : null}
      <ul className="grid gap-3">
        {enabled.map((platform) => {
          const label = PROVIDERS[platform].label;
          const connection = connections.find((c) => c.platform === platform);
          return (
            <li
              key={platform}
              data-social={platform}
              className="grid gap-2 border-b border-line pb-3 last:border-0 last:pb-0"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <b>{label}</b>
                {connection ? (
                  <Badge variant={connection.lastError ? "warning" : "success"}>
                    {connection.lastError ? "Güncellenemedi" : "Doğrulandı"}
                  </Badge>
                ) : null}
              </div>
              {connection ? (
                <>
                  <p className="text-[14px]">
                    {connection.username ? `${connection.username} · ` : ""}
                    {connection.followers?.toLocaleString("tr-TR") ?? "—"}{" "}
                    takipçi
                    {connection.syncedAt ? (
                      <span className="text-muted">
                        {" "}
                        · son güncelleme {moment.format(connection.syncedAt)}
                      </span>
                    ) : null}
                  </p>
                  {connection.lastError ? (
                    <p className="text-[14px] text-bad">
                      {connection.lastError}
                    </p>
                  ) : null}
                  <form action={removeSocialAction.bind(null, platform)}>
                    <Button type="submit" variant="ghost" size="sm">
                      {label} bağlantısını kaldır
                    </Button>
                  </form>
                </>
              ) : (
                // Düz bağlantı: önceden getirme (prefetch) OAuth yönlendirmesini tetiklemesin.
                <a
                  href={`/api/sosyal/${platform}/baglan`}
                  className="justify-self-start font-semibold underline underline-offset-4"
                >
                  {label} hesabını bağla
                </a>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
