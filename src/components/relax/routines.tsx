"use client";

import { Check, ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { useEffect, useState } from "react";
import { buttonClasses } from "@/components/ui/button";
import { fillTemplate } from "@/lib/domain/db-errors";
import { useI18n } from "@/lib/i18n/provider";
import { cx } from "@/lib/utils";

type RoutineKey = "desk" | "mobility" | "unwind";

/**
 * Short chair-friendly routines. Each step has a timer; when it runs out the
 * next step starts. You can also jump to any step from the list.
 */
export function Routines() {
  const { t } = useI18n();
  const r = t.relax;
  const [key, setKey] = useState<RoutineKey>("desk");
  const routine = r.routines[key];
  // Where we are: the step and the seconds left on it. left = 0 on the last
  // step means the routine is finished.
  const [pos, setPos] = useState({ step: 0, left: routine.steps[0].seconds });
  const [running, setRunning] = useState(false);
  const { step, left } = pos;
  const finished = left <= 0;
  const ticking = running && !finished;

  function go(i: number, keepRunning = running) {
    setPos({ step: i, left: routine.steps[i].seconds });
    setRunning(keepRunning);
  }

  useEffect(() => {
    if (!ticking) return;
    const steps = routine.steps;
    const id = setInterval(
      () =>
        setPos((p) =>
          p.left > 1
            ? { ...p, left: p.left - 1 }
            : p.step + 1 < steps.length
              ? { step: p.step + 1, left: steps[p.step + 1].seconds }
              : { ...p, left: 0 },
        ),
      1000,
    );
    return () => clearInterval(id);
  }, [ticking, routine.steps]);

  const current = routine.steps[step];
  const progress = 1 - left / current.seconds;

  return (
    <div className="flex flex-col gap-5">
      <div
        role="tablist"
        aria-label={r.sections.move}
        className="glass-track flex w-full max-w-xl rounded-full p-1"
      >
        {(["desk", "mobility", "unwind"] as const).map((k) => (
          <button
            key={k}
            role="tab"
            type="button"
            aria-selected={k === key}
            onClick={() => {
              setKey(k);
              setPos({ step: 0, left: r.routines[k].steps[0].seconds });
              setRunning(false);
            }}
            className={cx(
              "flex min-h-11 flex-1 flex-col items-center justify-center rounded-full px-3 text-[0.9rem] font-semibold",
              k === key ? "glass-lens text-ink" : "text-ink/60 hover:text-ink",
            )}
          >
            {r.routines[k].title}
            <span className="text-xs font-medium text-muted">
              {r.routines[k].minutes}
            </span>
          </button>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
        <div className="flex flex-col gap-5 rounded-[var(--radius-card)] border border-line bg-canvas p-6 shadow-soft">
          <p className="text-sm font-semibold text-action">
            {fillTemplate(r.stepOf, [
              String(step + 1),
              String(routine.steps.length),
            ])}
          </p>
          <div className="flex items-center gap-6">
            <svg
              viewBox="0 0 120 120"
              className="size-28 shrink-0 -rotate-90"
              aria-hidden="true"
            >
              <circle
                cx="60"
                cy="60"
                r="52"
                fill="none"
                stroke="var(--color-sky-100)"
                strokeWidth="10"
              />
              <circle
                cx="60"
                cy="60"
                r="52"
                fill="none"
                stroke="var(--color-action)"
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={2 * Math.PI * 52}
                strokeDashoffset={
                  (1 - (finished ? 1 : progress)) * 2 * Math.PI * 52
                }
                className="transition-[stroke-dashoffset] duration-1000 ease-linear"
              />
            </svg>
            <div className="flex flex-col gap-1">
              <h3 className="text-2xl font-semibold tracking-tight">
                {finished ? r.finished : current.title}
              </h3>
              {!finished && (
                <p className="text-lg text-ink/80">{current.body}</p>
              )}
              {!finished && (
                <p className="tabular text-muted">
                  {fillTemplate(r.seconds, [String(Math.max(0, left))])}
                </p>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={buttonClasses("secondary")}
              onClick={() => go(Math.max(0, step - 1))}
              disabled={step === 0}
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
              {r.back}
            </button>
            <button
              type="button"
              className={buttonClasses("primary")}
              onClick={() => {
                if (finished) go(0, true);
                else setRunning((v) => !v);
              }}
            >
              {ticking ? (
                <Pause className="size-4" aria-hidden="true" />
              ) : (
                <Play className="size-4" aria-hidden="true" />
              )}
              {ticking
                ? r.pause
                : finished
                  ? r.again
                  : step === 0 && left === current.seconds
                    ? r.start
                    : r.resume}
            </button>
            <button
              type="button"
              className={buttonClasses("secondary")}
              onClick={() => go(Math.min(routine.steps.length - 1, step + 1))}
              disabled={step === routine.steps.length - 1}
            >
              {r.next}
              <ChevronRight className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <ol className="flex flex-col gap-1.5">
          {routine.steps.map((s, i) => (
            <li key={s.title}>
              <button
                type="button"
                onClick={() => go(i)}
                aria-current={i === step ? "step" : undefined}
                className={cx(
                  "flex min-h-12 w-full items-center gap-3 rounded-[var(--radius-field)] px-3 text-left",
                  i === step ? "bg-sky-100 font-semibold" : "hover:bg-sky-50",
                )}
              >
                <span
                  className={cx(
                    "flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                    i < step || finished
                      ? "bg-success text-white"
                      : i === step
                        ? "bg-action text-white"
                        : "bg-sky-100 text-ink",
                  )}
                >
                  {i < step || finished ? (
                    <Check className="size-4" aria-hidden="true" />
                  ) : (
                    i + 1
                  )}
                </span>
                <span className="flex-1">{s.title}</span>
                <span className="tabular text-sm text-muted">
                  {fillTemplate(r.seconds, [String(s.seconds)])}
                </span>
              </button>
            </li>
          ))}
        </ol>
      </div>
      <p className="text-sm text-muted">{r.safety}</p>
    </div>
  );
}

/** 5-4-3-2-1 grounding: one sense at a time. */
export function Grounding() {
  const { t } = useI18n();
  const r = t.relax;
  const [i, setI] = useState(0);
  const done = i >= r.ground.length;
  const item = r.ground[Math.min(i, r.ground.length - 1)];
  return (
    <div className="flex flex-col gap-5 rounded-[var(--radius-card)] border border-line bg-gradient-to-br from-sky-50 to-canvas p-6 shadow-soft">
      <div className="flex gap-2" aria-hidden="true">
        {r.ground.map((g, k) => (
          <span
            key={g.count}
            className={cx(
              "h-2 flex-1 rounded-full transition-colors",
              k < i || done
                ? "bg-action"
                : k === i
                  ? "bg-sky-300"
                  : "bg-sky-100",
            )}
          />
        ))}
      </div>
      <div aria-live="polite" className="flex min-h-32 items-center gap-6">
        {done ? (
          <p className="text-2xl font-semibold tracking-tight">
            {r.groundDone}
          </p>
        ) : (
          <>
            <span className="tabular flex size-20 shrink-0 items-center justify-center rounded-full bg-ink text-4xl font-semibold text-white">
              {item.count}
            </span>
            <div>
              <h3 className="text-2xl font-semibold tracking-tight">
                {item.title}
              </h3>
              <p className="text-lg text-ink/80">{item.body}</p>
            </div>
          </>
        )}
      </div>
      <div className="flex gap-2">
        {i > 0 && (
          <button
            type="button"
            className={buttonClasses("secondary")}
            onClick={() => setI(i - 1)}
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
            {r.back}
          </button>
        )}
        <button
          type="button"
          className={buttonClasses("primary")}
          onClick={() => setI(done ? 0 : i + 1)}
        >
          {done ? r.again : r.next}
          {!done && <ChevronRight className="size-4" aria-hidden="true" />}
        </button>
      </div>
    </div>
  );
}
