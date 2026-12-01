import { Card } from "@/components/ui/card";
import {
  formatSetting,
  SETTINGS,
  type SettingKey,
} from "@/lib/platform-settings";
import type { SettingChange } from "@/server/admin/settings";

const dateFormat = new Intl.DateTimeFormat("tr-TR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Europe/Istanbul",
});

function isKey(key: string): key is SettingKey {
  return key in SETTINGS;
}

export function SettingsLog({ changes }: { changes: SettingChange[] }) {
  return (
    <Card tone="white" className="grid content-start gap-3">
      <h2 className="font-display text-[20px] font-medium">
        Değişiklik günlüğü
      </h2>
      {changes.length ? (
        <ul className="grid gap-2 text-[14px]">
          {changes.map((change) => (
            <li
              key={change.id}
              className="grid gap-0.5 border-b border-line pb-2 last:border-0 last:pb-0"
            >
              <span>
                <b>
                  {isKey(change.key) ? SETTINGS[change.key].label : change.key}
                </b>
                :{" "}
                {isKey(change.key)
                  ? `${formatSetting(change.key, change.oldValue)} → ${formatSetting(change.key, change.newValue)}`
                  : "—"}
              </span>
              <span className="text-muted">
                {dateFormat.format(change.changedAt)} ·{" "}
                {change.changedBy ?? "—"}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted">Henüz değişiklik yok.</p>
      )}
    </Card>
  );
}
