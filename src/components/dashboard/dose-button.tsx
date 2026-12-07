"use client";

import { Check, LoaderCircle, Undo2 } from "lucide-react";
import { useActionState } from "react";
import { setDoseTakenAction } from "@/lib/actions/partner";
import { IDLE_RESULT } from "@/lib/actions/idle";
import { cx } from "@/lib/utils";

/** "Mark taken" / "Undo" for one dose. Saves to the database (dose_checkins). */
export function DoseButton({ rxId, time, taken, labels }: { rxId: string; time: string; taken: boolean; labels: { mark: string; undo: string; name: string } }) {
  const [state, action, pending] = useActionState(setDoseTakenAction, IDLE_RESULT);
  return (
    <form action={action} className="flex flex-col items-end gap-1">
      <input type="hidden" name="rxId" value={rxId} />
      <input type="hidden" name="time" value={time} />
      <input type="hidden" name="taken" value={taken ? "0" : "1"} />
      <button
        type="submit"
        disabled={pending}
        aria-label={`${taken ? labels.undo : labels.mark}: ${labels.name}, ${time}`}
        className={cx(
          "inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors disabled:opacity-60",
          taken ? "border border-line bg-canvas text-muted hover:text-ink" : "bg-action text-white hover:bg-action-strong",
        )}
      >
        {pending ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : taken ? <Undo2 className="size-4" aria-hidden="true" /> : <Check className="size-4" aria-hidden="true" />}
        {taken ? labels.undo : labels.mark}
      </button>
      {state.status === "error" && (
        <p role="alert" className="text-sm text-danger">
          {state.message}
        </p>
      )}
    </form>
  );
}
