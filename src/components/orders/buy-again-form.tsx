"use client";

import { RotateCcw } from "lucide-react";
import { startTransition, useActionState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button, ButtonLink } from "@/components/ui/button";
import { IDLE_RESULT } from "@/lib/actions/idle";
import { buyAgainAction } from "@/lib/actions/reorder";
import { useI18n } from "@/lib/i18n/provider";

/** Puts a past order back in the cart, then says what was added and what wasn't. */
export function BuyAgainForm({ orderId }: { orderId: string }) {
  const { t } = useI18n();
  const [state, action, pending] = useActionState(buyAgainAction, IDLE_RESULT);

  return (
    <div className="flex flex-col gap-3">
      <Button
        pending={pending}
        icon={<RotateCcw className="size-4" aria-hidden="true" />}
        onClick={() => {
          const formData = new FormData();
          formData.set("orderId", orderId);
          startTransition(() => action(formData));
        }}
      >
        {t.orders.buyAgain}
      </Button>
      <p className="text-sm text-muted">{t.orders.buyAgainHint}</p>
      <div aria-live="polite" className="flex flex-col gap-3">
        {state.status === "success" && (
          <>
            <Alert tone="success">{state.message}</Alert>
            <ButtonLink href="/cart" variant="secondary">
              {t.cart.title}
            </ButtonLink>
          </>
        )}
        {state.status === "error" && <Alert tone="danger">{state.message}</Alert>}
      </div>
    </div>
  );
}
