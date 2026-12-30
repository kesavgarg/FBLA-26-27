"use client";

import { Scale } from "lucide-react";
import { startTransition, useActionState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { IDLE_RESULT } from "@/lib/actions/idle";
import { fitCartToBudgetAction } from "@/lib/actions/reorder";
import type { BudgetPlan } from "@/lib/domain/budget";
import { fillTemplate } from "@/lib/domain/db-errors";
import { formatCents } from "@/lib/format";
import { useI18n } from "@/lib/i18n/provider";

/**
 * Shown when the cart is over the spending limit. Lists exactly what would
 * change before the customer agrees; nothing is removed automatically.
 */
export function BudgetFit({ plan, hasPrescription }: { plan: BudgetPlan; hasPrescription: boolean }) {
  const { t } = useI18n();
  const [state, action, pending] = useActionState(fitCartToBudgetAction, IDLE_RESULT);

  return (
    <section aria-labelledby="fit-title" className="flex flex-col gap-3 rounded-[var(--radius-field)] border border-sky-200 bg-sky-50 p-4">
      <h3 id="fit-title" className="flex items-center gap-2 font-semibold">
        <Scale className="size-5 text-action" aria-hidden="true" />
        {t.cart.fitTitle}
      </h3>
      <p className="text-[0.94rem]">{fillTemplate(t.cart.fitBody, [formatCents(plan.totalCents)])}</p>
      <ul className="tabular flex list-disc flex-col gap-1 pl-5 text-[0.94rem] font-medium">
        {plan.changes.map((change) => (
          <li key={change.productId}>
            {change.to === 0
              ? fillTemplate(t.cart.fitRemove, [change.name])
              : fillTemplate(t.cart.fitReduce, [change.name, String(change.from), String(change.to)])}
          </li>
        ))}
      </ul>
      {hasPrescription && <p className="text-sm text-muted">{t.cart.fitRxKept}</p>}
      <Button variant="secondary" pending={pending} onClick={() => startTransition(() => action())}>
        {t.cart.fitApply}
      </Button>
      {state.status === "error" && <Alert tone="danger">{state.message}</Alert>}
    </section>
  );
}
