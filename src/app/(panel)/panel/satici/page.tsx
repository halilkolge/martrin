import type { Metadata } from "next";

import { PanelPlaceholder } from "@/components/panel/panel-placeholder";
import { requireRole } from "@/server/auth/session";

export const metadata: Metadata = {
  title: "Satıcı paneli | Martrin",
  robots: { index: false },
};

export default async function PanelSaticiPage() {
  await requireRole("/panel/satici");
  return <PanelPlaceholder title="Satıcı paneli" />;
}
