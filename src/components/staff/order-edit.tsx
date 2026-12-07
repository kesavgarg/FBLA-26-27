"use client";

import { CalendarClock, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import {
  addOrderItemAction,
  reschedulePickupAction,
  setOrderItemQuantityAction,
} from "@/lib/actions/staff";
import { formatCents } from "@/lib/format";
import { ActionForm } from "./action-form";

type Item = {
  productId: string;
  name: string;
  quantity: number;
  unitPriceCents: number;
  rxNumber: string | null;
};

/** Change one line's quantity, or remove it. */
export function OrderItemEditor({
  orderId,
  item,
  onlyItem,
}: {
  orderId: string;
  item: Item;
  onlyItem: boolean;
}) {
  return (
    <ActionForm
      action={setOrderItemQuantityAction}
      hidden={{ orderId, productId: item.productId }}
      className="flex flex-col gap-2 py-3"
    >
      {(_, pending) => (
        <div className="flex flex-wrap items-center gap-3">
          <input
            name="quantity"
            inputMode="numeric"
            defaultValue={item.quantity}
            aria-label={`Quantity of ${item.name}`}
            className="tabular h-11 w-16 rounded-[var(--radius-field)] border border-line-strong px-3"
          />
          <span className="min-w-0 flex-1">
            {item.name}
            {item.rxNumber && (
              <span className="ml-2 text-sm text-warning">{item.rxNumber}</span>
            )}
            <span className="block text-sm text-muted">
              {formatCents(item.unitPriceCents)} each
            </span>
          </span>
          <span className="tabular">
            {formatCents(item.quantity * item.unitPriceCents)}
          </span>
          <Button type="submit" variant="secondary" pending={pending}>
            Update
          </Button>
          {!onlyItem && (
            <Button
              type="submit"
              name="remove"
              value="true"
              variant="quiet"
              className="text-danger"
              aria-label={`Remove ${item.name}`}
              icon={<Trash2 className="size-4" aria-hidden="true" />}
            >
              Remove
            </Button>
          )}
        </div>
      )}
    </ActionForm>
  );
}

/** Add an over-the-counter product to the order. */
export function AddOrderItemForm({
  orderId,
  products,
}: {
  orderId: string;
  products: Array<{
    id: string;
    name: string;
    priceCents: number;
    stock: number;
  }>;
}) {
  return (
    <ActionForm
      action={addOrderItemAction}
      hidden={{ orderId }}
      className="grid gap-3 sm:grid-cols-[1fr_6rem_auto] sm:items-end"
    >
      {(state, pending) => (
        <>
          <Field
            id="add-item-product"
            label="Add a product"
            error={state.fieldErrors?.productId}
          >
            {(d, i) => (
              <Select
                id="add-item-product"
                name="productId"
                defaultValue=""
                aria-describedby={d}
                aria-invalid={i}
              >
                <option value="" disabled>
                  Choose…
                </option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} · {formatCents(p.priceCents)} · {p.stock} in stock
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field
            id="add-item-qty"
            label="Qty"
            error={state.fieldErrors?.quantity}
          >
            {(d, i) => (
              <Input
                id="add-item-qty"
                name="quantity"
                inputMode="numeric"
                defaultValue="1"
                aria-describedby={d}
                aria-invalid={i}
              />
            )}
          </Field>
          <Button
            type="submit"
            variant="secondary"
            pending={pending}
            icon={<Plus className="size-4" aria-hidden="true" />}
          >
            Add
          </Button>
        </>
      )}
    </ActionForm>
  );
}

/** Move a pickup order to another time that has room. */
export function ReschedulePickupForm({
  orderId,
  current,
  slots,
}: {
  orderId: string;
  current: string | null;
  slots: Array<{ id: string; label: string; remaining: number }>;
}) {
  return (
    <ActionForm
      action={reschedulePickupAction}
      hidden={{ orderId }}
      className="flex flex-col gap-3"
    >
      {(_, pending) => (
        <>
          <label htmlFor="reschedule-slot" className="font-semibold">
            Pickup time
          </label>
          <Select
            id="reschedule-slot"
            name="slotId"
            defaultValue={current ?? ""}
          >
            {slots.map((s) => (
              <option
                key={s.id}
                value={s.id}
                disabled={s.id !== current && s.remaining <= 0}
              >
                {s.label}
                {s.id === current
                  ? " (current)"
                  : s.remaining <= 0
                    ? " (full)"
                    : ` · ${s.remaining} open`}
              </option>
            ))}
          </Select>
          <Button
            type="submit"
            variant="secondary"
            pending={pending}
            className="self-start"
            icon={<CalendarClock className="size-4" aria-hidden="true" />}
          >
            Move pickup
          </Button>
        </>
      )}
    </ActionForm>
  );
}
