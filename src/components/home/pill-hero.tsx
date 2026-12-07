"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useReducedMotionRef } from "@/components/effects/use-reduced-motion";
import { buttonClasses } from "@/components/ui/button";
import type { HeroScene } from "@/lib/three/hero-scene";

export type PillHeroCopy = {
  since: string;
  note: string;
  title: string;
  body: string;
  motto: string;
  signIn: string;
  createAccount: string;
  shop: string;
  scroll: string;
  skip: string;
  openTitle: string;
  openBody: string;
  swirlTitle: string;
  swirlBody: string;
  canvasNote: string;
  chips: { key: string; label: string; href: string; color: string }[];
};

const clamp = (v: number) => Math.min(1, Math.max(0, v));
/** Opacity of a layer that fades in over [a,b] and out over [c,d]. */
const band = (p: number, a: number, b: number, c: number, d: number) =>
  clamp((p - a) / (b - a)) * (1 - clamp((p - c) / (d - c)));

/**
 * A tall scroll track with a sticky stage. A 3D pill bottle opens as the
 * page scrolls and pills swirl out. Reduced motion shows one still frame.
 */
export function PillHero({ copy }: { copy: PillHeroCopy }) {
  const track = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const wordmark = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotionRef();
  const [still, setStill] = useState(false);
  const [failed, setFailed] = useState(false);

  // Mirror the reduced-motion ref into state without setting state in an effect body.
  useEffect(() => {
    const id = window.setInterval(() => setStill((s) => (s === reduced.current ? s : reduced.current)), 250);
    const first = window.setTimeout(() => setStill(reduced.current), 0);
    return () => {
      window.clearInterval(id);
      window.clearTimeout(first);
    };
  }, [reduced]);

  useEffect(() => {
    const el = canvas.current;
    const trackEl = track.current;
    if (!el || !trackEl) return;
    let scene: HeroScene | null = null;
    let cancelled = false;
    let raf = 0;

    const progress = () => {
      if (still) return 0.52;
      const rect = trackEl.getBoundingClientRect();
      const total = Math.max(1, rect.height - window.innerHeight);
      return clamp(-rect.top / total);
    };

    const paint = () => {
      raf = 0;
      const p = progress();
      scene?.setProgress(p);
      const o = [
        band(p, -1, -0.5, 0.12, 0.22),
        band(p, 0.14, 0.24, 0.3, 0.4),
        band(p, 0.5, 0.6, 0.8, 0.88),
        band(p, 0.82, 0.92, 2, 3),
      ];
      const show = still ? [1, 0, 1, 0] : o;
      trackEl.querySelectorAll<HTMLElement>("[data-layer]").forEach((node) => {
        const i = Number(node.dataset.layer);
        const v = show[i];
        node.style.opacity = String(v);
        node.style.transform = `translateY(${(1 - v) * (i === 0 ? -10 : 18)}px)`;
        node.style.pointerEvents = v > 0.5 ? "auto" : "none";
        if (v < 0.05) node.setAttribute("inert", "");
        else node.removeAttribute("inert");
      });
      if (wordmark.current) wordmark.current.style.opacity = String(still ? 0.12 : 1 - clamp(p / 0.35) * 0.88);
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(paint);
    };

    import("@/lib/three/hero-scene")
      .then(({ createHeroScene }) => {
        if (cancelled) return;
        try {
          scene = createHeroScene(el, { brand: "Goodson Drug Co.", title: "Refill", sub: "in three taps", tag: "Since 1959", count: "Cumming, GA", accent: "baby" });
        } catch {
          setFailed(true);
          return;
        }
        scene.setStill(still);
        scene.setProgress(progress());
        paint();
      })
      .catch(() => setFailed(true));

    const io = new IntersectionObserver(([entry]) => scene?.setVisible(entry.isIntersecting));
    io.observe(trackEl);
    const onResize = () => {
      scene?.resize();
      schedule();
    };
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", onResize);
    paint();

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", onResize);
      scene?.dispose();
    };
  }, [still]);

  return (
    <section aria-label={copy.canvasNote} className="relative bg-[#0B1E30] text-white">
      <div ref={track} className={still ? "h-[100svh]" : "h-[440svh]"}>
        <div className="sticky top-0 h-[100svh] overflow-hidden">
          {/* ground: navy with a baby-blue glow */}
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{
              background:
                "radial-gradient(60% 55% at 62% 55%, rgba(31,111,168,0.55), rgba(11,30,48,0) 70%), radial-gradient(40% 40% at 20% 90%, rgba(169,216,245,0.12), rgba(11,30,48,0) 70%)",
            }}
          />
          <div
            ref={wordmark}
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-[14svh] select-none text-center font-serif text-[clamp(5rem,22vw,20rem)] leading-none font-semibold tracking-tight text-white/90"
          >
            Goodson
          </div>

          {!failed && (
            <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 h-full w-full" />
          )}

          {/* layer 0: promise */}
          <div data-layer="0" className="absolute inset-x-0 bottom-0 wrap bg-gradient-to-t from-[#0B1E30] via-[#0B1E30]/85 to-transparent pt-16 pb-28 sm:bg-none sm:pt-0 sm:pb-14">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div className="max-w-md lg:max-w-sm xl:max-w-md">
                <p className="text-sm font-semibold tracking-[0.18em] text-sky-300 uppercase">{copy.since}</p>
                <h1 className="mt-3 text-[2rem] leading-[1.08] font-semibold tracking-tight sm:text-4xl xl:text-5xl">{copy.title}</h1>
                <p className="mt-3 hidden text-lg text-sky-100/85 sm:block">{copy.body}</p>
                <p className="mt-4 hidden font-serif text-lg text-sky-100 sm:block">“{copy.motto}”</p>
              </div>
              <div className="hidden flex-col items-start gap-3 text-sm text-sky-100/80 sm:flex sm:items-end">
                <span>{copy.note}</span>
                <span className="inline-flex items-center gap-2 font-semibold text-white">
                  {copy.scroll}
                  <span aria-hidden="true" className="inline-block h-9 w-5 rounded-full border border-white/50 p-1">
                    <span className="block h-2 w-full animate-bounce rounded-full bg-sky-300 motion-reduce:animate-none" />
                  </span>
                </span>
              </div>
            </div>
          </div>

          {/* layer 1: open */}
          <div data-layer="1" className="absolute inset-x-0 bottom-0 wrap bg-gradient-to-t from-[#0B1E30] via-[#0B1E30]/85 to-transparent pt-16 pb-28 opacity-0 sm:inset-y-0 sm:right-auto sm:left-0 sm:flex sm:items-center sm:bg-none sm:py-0">
            <div className="max-w-md">
              <h2 className="text-3xl leading-tight font-semibold tracking-tight sm:text-6xl">{copy.openTitle}</h2>
              <p className="mt-4 text-lg text-sky-100/85">{copy.openBody}</p>
            </div>
          </div>

          {/* layer 2: swirl + category chips */}
          <div data-layer="2" className="absolute inset-x-0 bottom-0 wrap bg-gradient-to-t from-[#0B1E30] via-[#0B1E30]/85 to-transparent pt-16 pb-28 opacity-0 sm:inset-y-0 sm:right-auto sm:left-0 sm:flex sm:items-center sm:bg-none sm:py-0">
            <div className="max-w-md">
              <h2 className="text-3xl leading-tight font-semibold tracking-tight sm:text-5xl">{copy.swirlTitle}</h2>
              <p className="mt-4 text-lg text-sky-100/85">{copy.swirlBody}</p>
              <ul className="mt-6 flex flex-wrap gap-2">
                {copy.chips.map((c) => (
                  <li key={c.key}>
                    <Link
                      href={c.href}
                      className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/25 bg-white/10 px-4 text-sm font-semibold backdrop-blur hover:border-sky-300 hover:bg-white/20"
                    >
                      <span aria-hidden="true" className="size-3 rounded-full" style={{ background: c.color }} />
                      {c.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* layer 3: call to action */}
          <div data-layer="3" className="absolute inset-x-0 bottom-0 wrap pb-28 opacity-0 sm:pb-16">
            <div className="flex flex-wrap gap-3">
              <Link href="/login" className={buttonClasses("bright", "lg")}>{copy.signIn}</Link>
              <Link href="/register" className={buttonClasses("outline", "lg")}>{copy.createAccount}</Link>
              <Link href="/shop" className={buttonClasses("outline", "lg")}>{copy.shop}</Link>
            </div>
          </div>

          {!still && (
            <a
              href="#shop"
              className="absolute top-4 right-4 z-10 rounded-full bg-white/10 px-4 py-2 text-sm font-semibold backdrop-blur hover:bg-white/20 sm:right-8"
            >
              {copy.skip}
            </a>
          )}
        </div>
      </div>
    </section>
  );
}
