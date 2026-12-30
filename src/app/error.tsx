"use client";

import { RotateCw } from "lucide-react";
import { useEffect } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n/provider";

/**
 * Shown inside the normal site layout when a page fails (for example when
 * the database can't be reached). "Try again" re-runs only the failed part.
 */
export default function PageError({ error, retry }: { error: unknown; retry: () => void }) {
  const { t } = useI18n();
  useEffect(() => console.error(error), [error]);

  return (
    <div className="wrap flex flex-1 flex-col items-start justify-center gap-5 py-20">
      <h1 className="text-[2.1rem] font-semibold tracking-tight">{t.errors.pageFailedTitle}</h1>
      <p className="max-w-prose text-lg text-ink/80">{t.errors.pageFailedBody}</p>
      <div className="flex flex-wrap gap-3">
        <Button size="lg" onClick={() => retry()} icon={<RotateCw className="size-5" aria-hidden="true" />}>
          {t.errors.tryAgain}
        </Button>
        <ButtonLink href="/shop" size="lg" variant="secondary">
          {t.cart.browse}
        </ButtonLink>
      </div>
    </div>
  );
}
