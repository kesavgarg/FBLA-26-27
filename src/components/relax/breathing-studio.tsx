"use client";

import {
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Square,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useReducedMotionRef } from "@/components/effects/use-reduced-motion";
import { fillTemplate } from "@/lib/domain/db-errors";
import { useI18n } from "@/lib/i18n/provider";
import { cx } from "@/lib/utils";
import {
  DandelionScene,
  OrbScene,
  TideScene,
  type BreathState,
} from "./scenes";

type Phase = "inhale" | "hold" | "exhale";
type PatternKey = "calm" | "box" | "sleep";
type SceneKey = "dandelion" | "orb" | "tide";

/** Breathing patterns as [phase, seconds] steps. */
const PATTERNS: Record<PatternKey, [Phase, number][]> = {
  calm: [
    ["inhale", 5],
    ["exhale", 5],
  ],
  box: [
    ["inhale", 4],
    ["hold", 4],
    ["exhale", 4],
    ["hold", 4],
  ],
  sleep: [
    ["inhale", 4],
    ["hold", 7],
    ["exhale", 8],
  ],
};
const LENGTHS = [1, 3, 5];
const SCENES = {
  dandelion: DandelionScene,
  orb: OrbScene,
  tide: TideScene,
} satisfies Record<SceneKey, unknown>;

/** Smooth in-and-out curve so the scene never jerks at a phase change. */
const ease = (x: number) =>
  0.5 - Math.cos(Math.PI * Math.min(1, Math.max(0, x))) / 2;

/** Where in the pattern we are after `elapsed` seconds. */
export function breathAt(pattern: [Phase, number][], elapsed: number) {
  const cycle = pattern.reduce((sum, [, s]) => sum + s, 0);
  let pos = elapsed % cycle;
  let level = 0;
  for (let i = 0; i < pattern.length; i++) {
    const [phase, seconds] = pattern[i];
    if (pos < seconds) {
      const before = i === 0 ? "exhale" : pattern[i - 1][0];
      if (phase === "inhale") level = ease(pos / seconds);
      else if (phase === "exhale") level = 1 - ease(pos / seconds);
      else level = before === "inhale" ? 1 : 0;
      return {
        phase,
        left: Math.ceil(seconds - pos),
        level,
        breaths: Math.floor(elapsed / cycle),
        cycle,
      };
    }
    pos -= seconds;
  }
  return {
    phase: "exhale" as Phase,
    left: 0,
    level: 0,
    breaths: Math.floor(elapsed / cycle),
    cycle,
  };
}

const clock = (s: number) =>
  `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/**
 * The breathing studio: pick a scene, a pattern and a length, then breathe
 * along. Words ("Breathe in", "Hold") and a countdown guide you even with
 * Reduce Motion on or with your eyes on the words instead of the scene.
 */
export function BreathingStudio() {
  const { t } = useI18n();
  const r = t.relax;
  const [scene, setScene] = useState<SceneKey>("dandelion");
  const [pattern, setPattern] = useState<PatternKey>("calm");
  const [minutes, setMinutes] = useState(1);
  const [status, setStatus] = useState<"ready" | "running" | "paused" | "done">(
    "ready",
  );
  const [view, setView] = useState({
    phase: "ready" as Phase | "ready",
    left: 0,
    elapsed: 0,
    breaths: 0,
  });
  const [full, setFull] = useState(false);
  const [still, setStill] = useState(false);
  const reduced = useReducedMotionRef();
  const stageRef = useRef<HTMLDivElement>(null);
  const breath = useRef<BreathState>({
    level: 0.4,
    running: false,
    elapsed: 0,
    total: 60,
  });
  const elapsedRef = useRef(0);
  const total = minutes * 60;

  // Reduce Motion can change while the page is open.
  useEffect(() => {
    const sync = () => setStill(reduced.current);
    const first = setTimeout(sync, 0);
    const id = setInterval(sync, 500);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [reduced]);

  useEffect(() => {
    breath.current.total = total;
  }, [total]);

  // The session clock.
  useEffect(() => {
    if (status !== "running") {
      breath.current.running = false;
      return;
    }
    breath.current.running = true;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      elapsedRef.current = Math.min(
        total,
        elapsedRef.current + (now - last) / 1000,
      );
      last = now;
      const at = breathAt(PATTERNS[pattern], elapsedRef.current);
      breath.current.level = at.level;
      breath.current.elapsed = elapsedRef.current;
      setView((v) =>
        v.phase === at.phase &&
        v.left === at.left &&
        Math.floor(v.elapsed) === Math.floor(elapsedRef.current)
          ? v
          : {
              phase: at.phase,
              left: at.left,
              elapsed: elapsedRef.current,
              breaths: at.breaths,
            },
      );
      if (elapsedRef.current >= total) {
        setView((v) => ({
          ...v,
          breaths: Math.max(1, Math.round(total / at.cycle)),
        }));
        setStatus("done");
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [status, pattern, total]);

  // A slow idle "breath" while waiting, so the scene feels alive.
  useEffect(() => {
    if (status === "running") return;
    const id = setInterval(() => {
      if (status === "ready" || status === "done")
        breath.current.level = 0.35 + 0.1 * Math.sin(performance.now() / 1600);
    }, 50);
    return () => clearInterval(id);
  }, [status]);

  const reset = useCallback(() => {
    elapsedRef.current = 0;
    breath.current.elapsed = 0;
    setView({ phase: "ready", left: 0, elapsed: 0, breaths: 0 });
  }, []);

  useEffect(() => {
    const onChange = () =>
      setFull(document.fullscreenElement === stageRef.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  function toggleFull() {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void stageRef.current?.requestFullscreen?.();
  }

  const Scene = SCENES[scene];
  const phaseText =
    status === "done"
      ? fillTemplate(r.done, [String(view.breaths), clock(total)])
      : view.phase === "ready"
        ? r.phases.ready
        : r.phases[view.phase];
  const locked = status === "running" || status === "paused";

  return (
    <div className="flex flex-col gap-5">
      <div
        ref={stageRef}
        className={cx(
          "relative isolate overflow-hidden bg-[#030914] text-white",
          full
            ? "h-screen w-screen"
            : "aspect-[4/5] w-full rounded-[2rem] shadow-lift sm:aspect-[16/10] lg:aspect-[16/9]",
        )}
      >
        <Scene breath={breath} still={still} />

        {/* scene note */}
        <p className="absolute top-5 left-5 max-w-xs text-sm text-white/70">
          {still ? r.calmNote : r.sceneNotes[scene]}
        </p>
        {scene === "dandelion" && status !== "ready" && (
          <p className="tabular absolute top-5 right-5 rounded-full bg-white/10 px-3 py-1 text-sm text-white/80 backdrop-blur">
            {fillTemplate(r.seedsLeft, [
              String(Math.max(0, total - Math.floor(view.elapsed))),
            ])}
          </p>
        )}

        {/* guidance */}
        <div className="pointer-events-none absolute inset-x-0 bottom-28 flex flex-col items-center gap-2 px-6 text-center sm:bottom-32">
          <p
            aria-live="polite"
            className="text-[2rem] leading-tight font-semibold tracking-tight drop-shadow-[0_2px_12px_rgba(0,0,0,0.6)] sm:text-[2.6rem]"
          >
            {phaseText}
          </p>
          {status !== "ready" && status !== "done" && (
            <p className="tabular text-lg text-white/75">
              {view.left > 0 ? `${view.left} · ` : ""}
              {clock(Math.max(0, total - view.elapsed))}
            </p>
          )}
        </div>

        {/* controls */}
        <div className="absolute inset-x-3 bottom-3 flex flex-wrap items-center justify-center gap-2 rounded-[1.5rem] border border-white/15 bg-white/10 p-2 backdrop-blur-xl sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2">
          {status === "ready" && (
            <StageButton onClick={() => setStatus("running")} primary>
              <Play className="size-4" aria-hidden="true" />
              {r.begin}
            </StageButton>
          )}
          {status === "running" && (
            <StageButton onClick={() => setStatus("paused")} primary>
              <Pause className="size-4" aria-hidden="true" />
              {r.pause}
            </StageButton>
          )}
          {status === "paused" && (
            <StageButton onClick={() => setStatus("running")} primary>
              <Play className="size-4" aria-hidden="true" />
              {r.resume}
            </StageButton>
          )}
          {locked && (
            <StageButton
              onClick={() => {
                setStatus("ready");
                reset();
              }}
            >
              <Square className="size-4" aria-hidden="true" />
              {r.end}
            </StageButton>
          )}
          {status === "done" && (
            <StageButton
              primary
              onClick={() => {
                reset();
                setStatus("running");
              }}
            >
              <RotateCcw className="size-4" aria-hidden="true" />
              {r.again}
            </StageButton>
          )}
          <StageButton onClick={toggleFull}>
            {full ? (
              <Minimize2 className="size-4" aria-hidden="true" />
            ) : (
              <Maximize2 className="size-4" aria-hidden="true" />
            )}
            {full ? r.exitFullscreen : r.fullscreen}
          </StageButton>
        </div>
      </div>

      {/* pickers */}
      <div className="grid gap-4 md:grid-cols-3">
        <Choice
          label={r.scene}
          value={scene}
          onChange={(v) => setScene(v as SceneKey)}
          options={(["dandelion", "orb", "tide"] as const).map((k) => [
            k,
            r.scenes[k],
          ])}
        />
        <Choice
          label={r.pattern}
          value={pattern}
          disabled={locked}
          onChange={(v) => setPattern(v as PatternKey)}
          options={(["calm", "box", "sleep"] as const).map((k) => [
            k,
            r.patterns[k],
          ])}
        />
        <Choice
          label={r.length}
          value={String(minutes)}
          disabled={locked}
          onChange={(v) => {
            setMinutes(Number(v));
            if (status === "done") {
              reset();
              setStatus("ready");
            }
          }}
          options={LENGTHS.map((m) => [
            String(m),
            fillTemplate(r.minutes, [String(m)]),
          ])}
        />
      </div>
    </div>
  );
}

function StageButton({
  children,
  onClick,
  primary,
}: {
  children: React.ReactNode;
  onClick: () => void;
  primary?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        "inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-[0.94rem] font-semibold transition-colors",
        primary
          ? "bg-sky-300 text-ink hover:bg-white"
          : "text-white hover:bg-white/15",
      )}
    >
      {children}
    </button>
  );
}

/** A small segmented control (radio group) in the site's glass style. */
function Choice({
  label,
  value,
  options,
  onChange,
  disabled,
}: {
  label: string;
  value: string;
  options: (readonly [string, string])[];
  onChange: (v: string) => void;
  disabled?: boolean;
}) {
  return (
    <fieldset
      disabled={disabled}
      className="flex flex-col gap-2 disabled:opacity-55"
    >
      <legend className="mb-2 text-sm font-semibold text-muted">{label}</legend>
      <div className="glass-track flex rounded-full p-1">
        {options.map(([key, text]) => (
          <label
            key={key}
            className={cx(
              "flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-full px-3 text-center text-[0.9rem] font-semibold transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-action",
              value === key
                ? "glass-lens text-ink"
                : "text-ink/60 hover:text-ink",
            )}
          >
            <input
              type="radio"
              className="sr-only"
              name={label}
              value={key}
              checked={value === key}
              onChange={() => onChange(key)}
            />
            {text}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
