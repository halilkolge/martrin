import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function Forbidden() {
  return (
    <div className="grid place-items-center px-4 py-16 sm:px-8">
      <Card
        tone="white"
        className="grid max-w-lg justify-items-center gap-4 text-center"
      >
        <h1 className="font-display text-[28px] font-semibold leading-tight tracking-tight">
          Bu sayfayı görme yetkin yok
        </h1>
        <p className="text-muted">
          Hesabının rolü bu sayfaya erişmeye yetmiyor. Yanlışlık olduğunu
          düşünüyorsan bize yaz.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-4">
          <Button href="/">Ana sayfaya dön</Button>
          <Link href="/iletisim" className="underline">
            İletişim
          </Link>
        </div>
      </Card>
    </div>
  );
}
