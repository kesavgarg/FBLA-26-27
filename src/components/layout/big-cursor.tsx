"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Big cursor (Accessibility menu → Big cursor).
 *
 * For people who lose track of a small pointer: a large arrow with a dark
 * outline that shows on light and dark backgrounds, plus a name tag that
 * says what the pointer is over ("Add to cart", "Checkout"), read from the
 * same accessible name a screen reader uses.
 *
 * Inspired by the "User Cursor" component (Originkit): the tag follows the
 * pointer with spring physics. The arrow's tip never lags, so clicks land
 * exactly where the person points. Reduce Motion turns the spring off.
 *
 * Shown only on devices with a mouse or trackpad, and only while the setting
 * is on (html[data-cursor="big"]; globals.css hides the system pointer).
 */
export function BigCursor() {
  const [on, setOn] = useState(false);
  const arrowRef = useRef<HTMLDivElement>(null);
  const tagRef = useRef<HTMLDivElement>(null);
  const [name, setName] = useState("");

  // Follow the setting, and only use it with a precise pointer.
  useEffect(() => {
    const html = document.documentElement;
    const fine = window.matchMedia("(pointer: fine)");
    const update = () => setOn(html.dataset.cursor === "big" && fine.matches);
    update();
    const observer = new MutationObserver(update);
    observer.observe(html, { attributes: true, attributeFilter: ["data-cursor"] });
    fine.addEventListener("change", update);
    return () => {
      observer.disconnect();
      fine.removeEventListener("change", update);
    };
  }, []);

  useEffect(() => {
    if (!on) return;
    const pointer = { x: -100, y: -100, seen: false };
    const tag = { x: -100, y: -100, vx: 0, vy: 0 };
    let frame = 0;
    let last = 0;

    const place = (el: HTMLElement | null, x: number, y: number, visible: boolean) => {
      if (!el) return;
      el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      el.style.opacity = visible ? "1" : "0";
    };

    // Critically damped spring: the tag catches up smoothly, never overshoots.
    const step = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      const calm = document.documentElement.dataset.motion === "reduce" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const goalX = pointer.x + 30;
      const goalY = pointer.y + 34;
      if (calm) {
        tag.x = goalX;
        tag.y = goalY;
      } else {
        const w = 22; // stiffness (rad/s)
        tag.vx += (w * w * (goalX - tag.x) - 2 * w * tag.vx) * dt;
        tag.vy += (w * w * (goalY - tag.y) - 2 * w * tag.vy) * dt;
        tag.x += tag.vx * dt;
        tag.y += tag.vy * dt;
      }
      place(tagRef.current, tag.x, tag.y, pointer.seen);
      const moving = Math.abs(goalX - tag.x) + Math.abs(goalY - tag.y) > 0.3;
      frame = moving ? requestAnimationFrame(step) : 0;
      if (!moving) last = 0;
    };
    const wake = () => {
      if (!frame) frame = requestAnimationFrame(step);
    };

    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" && event.pointerType !== "pen") return;
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      if (!pointer.seen) {
        pointer.seen = true;
        tag.x = pointer.x + 30;
        tag.y = pointer.y + 34;
      }
      place(arrowRef.current, pointer.x, pointer.y, true);
      setName(nameUnder(event.target));
      wake();
    };
    const onLeave = () => {
      pointer.seen = false;
      place(arrowRef.current, pointer.x, pointer.y, false);
      place(tagRef.current, tag.x, tag.y, false);
    };

    document.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    window.addEventListener("blur", onLeave);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("blur", onLeave);
    };
  }, [on]);

  if (!on) return null;

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[2147483647] print:hidden">
      <div ref={arrowRef} className="absolute top-0 left-0 opacity-0" style={{ willChange: "transform" }}>
        {/* The arrow's tip is at (0, 0), exactly under the real pointer. */}
        <svg width="44" height="52" viewBox="0 0 22 26" className="drop-shadow-[0_2px_3px_rgba(14,34,53,0.45)]">
          <path
            d="M1.5 1.5 L1.5 20.5 L6.4 16.2 L9.6 23.6 L13.1 22.1 L9.9 14.8 L16.6 14.6 Z"
            fill="#FFFFFF"
            stroke="#0E2235"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      <div
        ref={tagRef}
        className={`absolute top-0 left-0 max-w-[16rem] truncate rounded-full bg-action px-3 py-1 text-sm font-semibold text-white shadow-lift ${name ? "" : "invisible"}`}
        style={{ willChange: "transform" }}
      >
        {name}
      </div>
    </div>
  );
}

/** The accessible name of the link, button or field under the pointer. */
function nameUnder(target: EventTarget | null): string {
  if (!(target instanceof Element)) return "";
  const el = target.closest("a[href], button, [role='button'], [role='switch'], [role='link'], input, select, textarea, summary, label");
  if (!el) return "";
  const labelled = el.getAttribute("aria-labelledby");
  const fromIds = labelled
    ? labelled
        .split(/\s+/)
        .map((id) => document.getElementById(id)?.textContent ?? "")
        .join(" ")
    : "";
  let text = el.getAttribute("aria-label") || fromIds;
  if (!text && (el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement)) {
    text = (el.labels?.[0]?.textContent ?? "") || el.getAttribute("placeholder") || "";
  }
  // A card link (a product, an order) is named by its heading, not every line in it.
  if (!text) text = el.querySelector("h1, h2, h3")?.textContent ?? "";
  if (!text) text = (el as HTMLElement).innerText || el.getAttribute("title") || "";
  return text.replace(/\s+/g, " ").trim().slice(0, 60);
}
