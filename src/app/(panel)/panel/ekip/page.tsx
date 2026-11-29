import type { Metadata } from "next";

import { PanelPlaceholder } from "@/components/panel/panel-placeholder";
import { requireRole } from "@/server/auth/session";

export const metadata: Metadata = {
  title: "Ekibim | Martrin",
  robots: { index: false },
};

export default async function PanelEkipPage() {
  await requireRole("/panel/ekip");
  return <PanelPlaceholder title="Ekibim" />;
}
