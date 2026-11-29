import type { Metadata } from "next";

import { PanelPlaceholder } from "@/components/panel/panel-placeholder";
import { requireRole } from "@/server/auth/session";

export const metadata: Metadata = {
  title: "Kazanç defteri | Martrin",
  robots: { index: false },
};

export default async function PanelKazancPage() {
  await requireRole("/panel/kazanc");
  return <PanelPlaceholder title="Kazanç defteri" />;
}
