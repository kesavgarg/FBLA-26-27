"use client";

import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { setDayOpenAction, setSlotCapacityAction } from "@/lib/actions/staff";
import { cx } from "@/lib/utils";
import { ActionForm } from "./action-form";

/** One pickup time: how many orders it takes, and how many are booked. */
export function SlotCapacityForm({
  slot,
}: {
  slot: { id: string; time: string; capacity: number; booked: number };
}) {
  const closed = slot.capacity === 0;
  const full = !closed && slot.booked >= slot.capacity;
  return (
    <ActionForm
      action={setSlotCapacityAction}
      hidden={{ slotId: slot.id }}
      className="contents"
    >
      {(_, pending) => (
        <div
          className={cx(
            "flex flex-col gap-1.5 rounded-[var(--radius-field)] border p-2.5",
            closed
              ? "border-line bg-canvas opacity-70"
              : full
                ? "border-warning/40 bg-warning-soft"
                : "border-line bg-canvas",
          )}
        >
          <div className="flex items-start justify-between gap-1">
            <span className="tabular font-semibold">{slot.time}</span>
            {!closed && slot.booked === 0 && (
              <button
                type="submit"
                name="capacity"
                value="0"
                disabled={pending}
                title={`Close ${slot.time}`}
                aria-label={`Close ${slot.time}`}
                className="-mt-1 -mr-1 grid size-8 shrink-0 place-items-center rounded-full text-muted hover:bg-danger-soft hover:text-danger disabled:opacity-50"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            )}
          </div>
          <span className="text-xs text-muted">
            {closed ? "Closed" : `${slot.booked} of ${slot.capacity} booked`}
          </span>
          <div className="flex items-center gap-1.5">
            <input
              name="capacity"
              inputMode="numeric"
              defaultValue={slot.capacity}
              aria-label={`Orders allowed at ${slot.time}`}
              className="tabular h-9 w-12 min-w-0 rounded-[var(--radius-field)] border border-line-strong px-2 text-sm"
            />
            <button
              type="submit"
              disabled={pending}
              className="min-h-9 rounded-[var(--radius-field)] px-2 text-sm font-semibold text-action hover:bg-sky-50 disabled:opacity-50"
            >
              Set
            </button>
          </div>
        </div>
      )}
    </ActionForm>
  );
}

/** Open or close a whole day of pickup times. */
export function DayToggle({
  day,
  label,
  open,
}: {
  day: string;
  label: string;
  open: boolean;
}) {
  return (
    <ActionForm
      action={setDayOpenAction}
      hidden={{ day, open: String(!open) }}
      className="flex flex-col items-end gap-2"
    >
      {(_, pending) => (
        <Button
          type="submit"
          variant={open ? "secondary" : "primary"}
          pending={pending}
        >
          {open ? `Close ${label}` : `Open ${label}`}
        </Button>
      )}
    </ActionForm>
  );
}
