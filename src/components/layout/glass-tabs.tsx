"use client";

import {
  Building2,
  CircleHelp,
  ClipboardList,
  Flower2,
  House,
  LayoutDashboard,
  MessagesSquare,
  ShieldCheck,
  ShoppingBag,
  Stethoscope,
  Store,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { cx } from "@/lib/utils";

/** A tab's left edge inside the track (each link sits in a positioned <li>). */
const leftOf = (el: HTMLElement) =>
  (el.parentElement?.offsetLeft ?? 0) + el.offsetLeft;

/** Icons are passed by name so a server component can build the tab list. */
const ICONS = {
  home: House,
  today: LayoutDashboard,
  shop: ShoppingBag,
  relax: Flower2,
  services: Building2,
  help: CircleHelp,
  profile: UserRound,
  team: MessagesSquare,
  backOffice: ClipboardList,
  doctor: Stethoscope,
  admin: ShieldCheck,
  store: Store,
} satisfies Record<string, LucideIcon>;
export type GlassIcon = keyof typeof ICONS;

export type GlassTab = {
  href: string;
  label: string;
  icon?: GlassIcon;
  /** Small count bubble (unread messages, etc.). */
  badge?: number;
  /** For filter tabs: the query value this tab stands for ("" = all). */
  match?: string;
};

/**
 * Apple-style "liquid glass" tab bar. A frosted pill holds the tabs and a
 * clear lens sits over the current one. The lens:
 *   - glides to a tab when you click it (before the next page even loads),
 *   - can be dragged along the bar; letting go opens the nearest tab,
 *   - follows the keyboard: ← → move between tabs, Enter opens.
 * Each tab is a normal link, so it works without JavaScript and screen
 * readers hear a list of links with the current page marked.
 *
 * variant "bar":  inline (header, shop categories)
 * variant "dock": floating at the bottom of the screen on phones and tablets
 */
export function GlassTabs({
  tabs,
  label,
  variant = "bar",
  queryKey,
  className,
}: {
  tabs: GlassTab[];
  label: string;
  variant?: "bar" | "dock";
  /** Filter mode: the active tab is chosen by this search param instead of the path. */
  queryKey?: string;
  className?: string;
}) {
  const pathname = usePathname();
  const search = useSearchParams();
  const router = useRouter();
  const trackRef = useRef<HTMLUListElement>(null);
  const linkRefs = useRef<(HTMLAnchorElement | null)[]>([]);

  // Which tab matches the page: the longest href that the path starts with.
  const routeIndex = (() => {
    if (queryKey) {
      const value = search.get(queryKey) ?? "";
      const found = tabs.findIndex((tab) => (tab.match ?? "") === value);
      return found === -1 ? 0 : found;
    }
    let best = -1;
    let bestLength = -1;
    tabs.forEach((tab, i) => {
      const hit =
        tab.href === "/"
          ? pathname === "/"
          : pathname === tab.href || pathname.startsWith(`${tab.href}/`);
      if (hit && tab.href.length > bestLength) {
        best = i;
        bestLength = tab.href.length;
      }
    });
    return best;
  })();

  // The lens moves at once on click; the route catches up a moment later.
  // (A pick only counts while the route is still the one it was made on.)
  const [pickedAt, setPickedAt] = useState<{
    index: number;
    route: number;
  } | null>(null);
  const active =
    pickedAt && pickedAt.route === routeIndex ? pickedAt.index : routeIndex;
  const setPicked = (index: number) =>
    setPickedAt({ index, route: routeIndex });

  const [lens, setLens] = useState<{ left: number; width: number } | null>(
    null,
  );
  const [drag, setDrag] = useState<{ x: number; near: number } | null>(null);

  // Measure the current tab. A ResizeObserver reports once as soon as it
  // starts watching, then again whenever the bar changes size.
  useLayoutEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const observer = new ResizeObserver(() => {
      const el = linkRefs.current[active];
      setLens(el ? { left: leftOf(el), width: el.offsetWidth } : null);
    });
    observer.observe(track);
    return () => observer.disconnect();
  }, [active]);

  /** The tab whose centre is closest to x (in track coordinates). */
  function nearest(x: number) {
    let best = 0;
    let distance = Infinity;
    linkRefs.current.forEach((el, i) => {
      if (!el) return;
      const d = Math.abs(leftOf(el) + el.offsetWidth / 2 - x);
      if (d < distance) {
        distance = d;
        best = i;
      }
    });
    return best;
  }

  // Dragging: press on the current tab and slide. A short press is still a
  // normal click; a real drag moves the lens and opens the tab you drop on.
  const press = useRef<{ x: number; left: number; id: number } | null>(null);
  const suppressClick = useRef(false);

  function onPointerDown(event: PointerEvent<HTMLUListElement>) {
    if (!lens || event.button !== 0) return;
    const onLens = linkRefs.current[active]?.contains(event.target as Node);
    press.current = onLens
      ? { x: event.clientX, left: lens.left, id: event.pointerId }
      : null;
  }
  function onPointerMove(event: PointerEvent<HTMLUListElement>) {
    if (!press.current || !lens || !trackRef.current) return;
    const dx = event.clientX - press.current.x;
    if (!drag && Math.abs(dx) < 6) return;
    if (!drag) event.currentTarget.setPointerCapture(press.current.id);
    const max = trackRef.current.offsetWidth - lens.width;
    const x = Math.max(0, Math.min(max, press.current.left + dx));
    setDrag({ x, near: nearest(x + lens.width / 2) });
  }
  function onPointerUp() {
    const wasDragging = drag && lens;
    press.current = null;
    if (!wasDragging) return;
    suppressClick.current = true;
    const index = drag.near;
    setDrag(null);
    go(index);
  }

  function go(index: number) {
    setPicked(index);
    const tab = tabs[index];
    if (tab && index !== routeIndex) router.push(tab.href);
  }

  // Roving focus with the arrow keys (Home/End jump to the ends).
  function onKeyDown(event: KeyboardEvent<HTMLUListElement>) {
    const current = linkRefs.current.findIndex(
      (el) => el === document.activeElement,
    );
    if (current === -1) return;
    const last = tabs.length - 1;
    const next =
      event.key === "ArrowRight"
        ? Math.min(last, current + 1)
        : event.key === "ArrowLeft"
          ? Math.max(0, current - 1)
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? last
              : null;
    if (next === null) return;
    event.preventDefault();
    linkRefs.current[next]?.focus();
  }

  const dock = variant === "dock";
  const lensLeft = drag ? drag.x : lens?.left;

  return (
    <nav
      aria-label={label}
      className={cx(
        dock &&
          "fixed inset-x-0 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 flex justify-center px-3 print:hidden",
        className,
      )}
    >
      <div
        className={cx(
          "glass-track relative rounded-full p-1.5",
          dock && "w-full max-w-[30rem]",
        )}
      >
        <ul
          ref={trackRef}
          onKeyDown={onKeyDown}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={() => {
            press.current = null;
            setDrag(null);
          }}
          onClickCapture={(event) => {
            if (suppressClick.current) {
              suppressClick.current = false;
              event.preventDefault();
            }
          }}
          // Dock: no sideways page pan, so the lens can be dragged by touch.
          // Bar: may sit in a strip that scrolls sideways on phones.
          className={cx(
            "relative flex items-stretch select-none",
            dock ? "touch-pan-y justify-between" : "touch-manipulation gap-0.5",
          )}
        >
          {lens && active !== -1 && (
            <div
              aria-hidden="true"
              className={cx(
                "glass-lens pointer-events-none absolute inset-y-0 z-0 rounded-full",
                drag && "is-dragging",
              )}
              style={{
                transform: `translateX(${lensLeft}px)`,
                width: lens.width,
              }}
            />
          )}
          {tabs.map((tab, i) => {
            const Icon = tab.icon ? ICONS[tab.icon] : null;
            const current = i === routeIndex;
            const lit = drag ? i === drag.near : i === active;
            return (
              <li
                key={tab.href}
                className={cx("relative z-10", dock && "flex-1")}
              >
                <Link
                  ref={(el) => {
                    linkRefs.current[i] = el;
                  }}
                  href={tab.href}
                  draggable={false}
                  scroll={!queryKey}
                  aria-current={
                    current ? (queryKey ? "true" : "page") : undefined
                  }
                  onClick={() => setPicked(i)}
                  className={cx(
                    "relative flex items-center justify-center rounded-full font-semibold whitespace-nowrap transition-colors duration-300",
                    dock
                      ? "min-h-14 flex-col gap-0.5 px-1 text-[0.7rem]"
                      : "min-h-11 gap-2 px-3.5 text-[0.93rem] 2xl:px-4",
                    lit ? "text-ink" : "text-ink/55 hover:text-ink",
                  )}
                >
                  {Icon && (
                    <Icon
                      className={cx(
                        dock ? "size-5" : "hidden size-4 2xl:block",
                        lit && "text-action",
                      )}
                      aria-hidden="true"
                    />
                  )}
                  <span className={cx(dock && "max-w-full truncate")}>
                    {tab.label}
                  </span>
                  {tab.badge ? (
                    <span className="tabular absolute top-1 right-1 flex min-w-4.5 items-center justify-center rounded-full bg-danger px-1 text-[0.65rem] leading-[1.1rem] font-bold text-white">
                      {tab.badge}
                      <span className="sr-only"> new</span>
                    </span>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}
