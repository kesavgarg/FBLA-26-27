import { Bell, Pill, Stethoscope, Store, UserRound } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { cx } from "@/lib/utils";

/**
 * Dashboard building blocks (server components, no JavaScript needed).
 * Style follows one rule set: white cards, 20px corners, the brand blue as
 * the single accent, navy for the one dark card.
 */

export function Panel({ title, action, children, className, id }: { title: string; action?: ReactNode; children: ReactNode; className?: string; id?: string }) {
  return (
    <section aria-labelledby={id} className={cx("flex flex-col gap-4 rounded-[var(--radius-card)] border border-line bg-canvas p-5 shadow-soft sm:p-6", className)}>
      <div className="flex items-center justify-between gap-3">
        <h2 id={id} className="text-lg font-semibold">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/**
 * Half-ring gauge made of short bars (like a speedometer). `percent` of the
 * bars are filled in the brand blue; the rest stay light.
 */
export function RingGauge({ percent, value, caption }: { percent: number; value: string; caption: string }) {
  const BARS = 28;
  const filled = Math.round((Math.max(0, Math.min(100, percent)) / 100) * BARS);
  return (
    <figure className="relative mx-auto w-full max-w-[17rem]">
      <svg viewBox="0 0 200 116" className="w-full" aria-hidden="true">
        {Array.from({ length: BARS }, (_, i) => {
          const angle = Math.PI - (i / (BARS - 1)) * Math.PI;
          const x1 = 100 + Math.cos(angle) * 64;
          const y1 = 104 - Math.sin(angle) * 64;
          const x2 = 100 + Math.cos(angle) * 92;
          const y2 = 104 - Math.sin(angle) * 92;
          return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} strokeWidth="7.5" strokeLinecap="round" stroke={i < filled ? "var(--color-action)" : "var(--color-sky-100)"} />;
        })}
      </svg>
      <figcaption className="absolute inset-x-0 bottom-0 flex flex-col items-center">
        <span className="tabular text-[2.6rem] leading-none font-semibold tracking-tight">{value}</span>
        <span className="mt-1 text-sm text-muted">{caption}</span>
      </figcaption>
    </figure>
  );
}

/**
 * Seven tall rounded bars, one per day. Today's bar is solid brand blue with
 * its value on a flag; the others are striped, so colour is never the only cue.
 */
export function WeekBars({ days, todayLabel, noneLabel }: { days: { label: string; percent: number | null; isToday: boolean }[]; todayLabel: string; noneLabel: string }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="relative grid h-56 grid-cols-7 items-end gap-2 sm:gap-3">
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-[10%] border-t border-dashed border-line-strong" />
        {days.map((day) => {
          const height = day.percent === null ? 8 : Math.max(10, day.percent);
          return (
            <div key={day.label} className="relative flex h-full items-end justify-center">
              {day.isToday && day.percent !== null && (
                <span className="tabular absolute -top-1 z-10 rounded-full bg-ink px-2 py-0.5 text-xs font-semibold text-white">{day.percent}%</span>
              )}
              <div
                className={cx("w-full max-w-14 rounded-[999px] transition-[height] duration-700", day.isToday ? "bg-action" : "week-stripes")}
                style={{ height: `${height}%` }}
                title={day.percent === null ? noneLabel : `${day.percent}%`}
              />
            </div>
          );
        })}
      </div>
      <ul className="grid grid-cols-7 gap-2 text-center text-xs text-muted sm:gap-3">
        {days.map((day) => (
          <li key={day.label} className={cx(day.isToday && "font-semibold text-ink")}>
            {day.isToday ? todayLabel : day.label}
            <span className="sr-only">: {day.percent === null ? noneLabel : `${day.percent}%`}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Message avatars: each sender gets its own icon and colour, like a chat app. */
const SENDERS = {
  pharmacy: { icon: Store, className: "bg-action text-white" },
  doctor: { icon: Stethoscope, className: "bg-success text-white" },
  you: { icon: UserRound, className: "bg-sky-200 text-ink" },
  goodson: { icon: Bell, className: "bg-ink text-white" },
  reminder: { icon: Pill, className: "bg-warning text-white" },
} as const;
export type Sender = keyof typeof SENDERS;

export function InboxRow({ sender, name, time, body, href, unread, tag, openLabel }: { sender: Sender; name: string; time: string; body: string; href?: string; unread?: boolean; tag?: string; openLabel: string }) {
  const { icon: Icon, className } = SENDERS[sender];
  const inner = (
    <>
      <span className={cx("relative flex size-10 shrink-0 items-center justify-center rounded-full", className)}>
        <Icon className="size-5" aria-hidden="true" />
        {unread && <span className="absolute -top-0.5 -right-0.5 size-3 rounded-full border-2 border-canvas bg-danger" aria-hidden="true" />}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex flex-wrap items-baseline gap-x-2">
          <span className="font-semibold">{name}</span>
          {tag && <span className="rounded-md bg-sky-100 px-1.5 text-[0.7rem] font-bold tracking-wide text-action uppercase">{tag}</span>}
          <span className="text-xs text-muted">{time}</span>
        </span>
        <span className="text-[0.95rem] text-ink/85">{body}</span>
      </span>
    </>
  );
  return (
    <li>
      {href ? (
        <Link href={href} className="-mx-2 flex gap-3 rounded-[var(--radius-field)] px-2 py-2.5 hover:bg-sky-50" aria-label={`${openLabel}: ${name}, ${body}`}>
          {inner}
        </Link>
      ) : (
        <div className="flex gap-3 py-2.5">{inner}</div>
      )}
    </li>
  );
}
