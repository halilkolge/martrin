"use client";

import { useEffect } from "react";

/** Production derlemesinde `/sw.js` service worker'ını kaydeder; ekrana bir şey çizmez. */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;
    // Site service worker olmadan da çalışır; kayıt hatası kullanıcıya yansıtılmaz.
    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .catch(() => undefined);
  }, []);

  return null;
}
