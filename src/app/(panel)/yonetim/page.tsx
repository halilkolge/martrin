import type { Metadata } from "next";

import { PanelPlaceholder } from "@/components/panel/panel-placeholder";
import { requireRole } from "@/server/auth/session";

export const metadata: Metadata = {
  title: "Platform ayarları | Martrin",
  robots: { index: false },
};

export default async function YonetimPage() {
  await requireRole("/yonetim");
  return <PanelPlaceholder title="Platform ayarları" />;
}
