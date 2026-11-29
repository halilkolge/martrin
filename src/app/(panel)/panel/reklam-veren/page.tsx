import type { Metadata } from "next";

import { PanelPlaceholder } from "@/components/panel/panel-placeholder";
import { requireRole } from "@/server/auth/session";

export const metadata: Metadata = {
  title: "Kampanyalarım | Martrin",
  robots: { index: false },
};

export default async function PanelReklamVerenPage() {
  await requireRole("/panel/reklam-veren");
  return <PanelPlaceholder title="Kampanyalarım" />;
}
