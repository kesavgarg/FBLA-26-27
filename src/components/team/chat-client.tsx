"use client";

import { LoaderCircle, SendHorizontal } from "lucide-react";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef } from "react";
import { markTeamReadAction, sendTeamMessageAction } from "@/lib/actions/partner";
import { IDLE_RESULT } from "@/lib/actions/idle";

/**
 * Message box for team chat. Enter sends, Shift+Enter adds a new line.
 * After sending, the box clears and the conversation refreshes.
 */
export function ChatComposer({ to, placeholder, sendLabel }: { to: string; placeholder: string; sendLabel: string }) {
  const [state, action, pending] = useActionState(sendTeamMessageAction, IDLE_RESULT);
  const formRef = useRef<HTMLFormElement>(null);
  const boxRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (state.status === "success") {
      formRef.current?.reset();
      boxRef.current?.focus();
    }
  }, [state]);

  return (
    <form ref={formRef} action={action} className="flex flex-col gap-1">
      <input type="hidden" name="to" value={to} />
      <div className="flex items-end gap-2 rounded-[var(--radius-card)] border border-line-strong bg-canvas p-2 focus-within:border-action">
        <label htmlFor="team-body" className="sr-only">
          {placeholder}
        </label>
        <textarea
          ref={boxRef}
          id="team-body"
          name="body"
          rows={1}
          maxLength={1000}
          required
          placeholder={placeholder}
          aria-invalid={Boolean(state.fieldErrors?.body)}
          aria-describedby={state.fieldErrors?.body ? "team-body-error" : undefined}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              formRef.current?.requestSubmit();
            }
          }}
          className="max-h-40 min-h-11 flex-1 resize-none bg-transparent px-2 py-2.5 outline-none"
        />
        <button type="submit" disabled={pending} className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-action text-white hover:bg-action-strong disabled:opacity-60">
          {pending ? <LoaderCircle className="size-5 animate-spin" aria-hidden="true" /> : <SendHorizontal className="size-5" aria-hidden="true" />}
          <span className="sr-only">{sendLabel}</span>
        </button>
      </div>
      {(state.fieldErrors?.body || state.message) && state.status === "error" && (
        <p id="team-body-error" role="alert" className="text-sm text-danger">
          {state.fieldErrors?.body ?? state.message}
        </p>
      )}
    </form>
  );
}

/**
 * Keeps the open conversation fresh: marks it read, scrolls to the newest
 * message, and checks for new messages every few seconds.
 */
export function ChatLive({ from, count }: { from: string; count: number }) {
  const router = useRouter();
  useEffect(() => {
    void markTeamReadAction(from);
  }, [from, count]);
  useEffect(() => {
    document.getElementById("chat-end")?.scrollIntoView({ block: "end" });
  }, [count]);
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 6000);
    return () => clearInterval(timer);
  }, [router]);
  return null;
}
