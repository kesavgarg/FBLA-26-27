"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotionRef } from "@/components/effects/use-reduced-motion";
import { fillTemplate } from "@/lib/domain/db-errors";
import { useI18n } from "@/lib/i18n/provider";

export type Mood = "great" | "okay" | "meh" | "unwell" | "alarm";
const SCALE: Mood[] = ["great", "okay", "meh", "unwell", "alarm"];

/**
 * Turn the survey answers so far into a mood for Goody.
 * Red flags always mean "alarm". Otherwise the pain score leads once it has
 * been asked; before that, the number of symptoms ticked. A fever nudges it
 * one step worse.
 */
export function moodFor({
  step,
  symptoms,
  redFlags,
  severity,
  temperature,
}: {
  step: number;
  symptoms: number;
  redFlags: number;
  severity: number;
  temperature: string;
}): Mood {
  if (redFlags > 0) return "alarm";
  let level =
    step >= 1
      ? severity <= 2
        ? 0
        : severity <= 4
          ? 1
          : severity <= 6
            ? 2
            : 3
      : symptoms === 0
        ? 0
        : symptoms <= 2
          ? 1
          : 2;
  const temp = Number(temperature);
  if (temp >= 100.4 && temp < 110) level += 1;
  return SCALE[Math.min(3, level)];
}

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const mix = (c1: number[], c2: number[], k: number) =>
  `rgb(${c1.map((v, i) => Math.round(lerp(v, c2[i], k))).join(",")})`;
// body colour along the mood scale: sky blue → pale blue → lilac → grey-blue → coral
const BODY = [
  [126, 196, 245],
  [150, 200, 236],
  [178, 186, 226],
  [160, 172, 196],
  [244, 140, 130],
];

/**
 * Goody, a small pill-shaped helper whose face follows the survey answers:
 * a big smile when you're fine, a worried frown as things sound worse, and
 * an alarmed face for red-flag symptoms. The face morphs smoothly between
 * moods; the words in the speech bubble say the same thing for screen
 * readers and for anyone who can't see the face.
 */
export function Goody({ mood }: { mood: Mood }) {
  const { t } = useI18n();
  const target = SCALE.indexOf(mood);
  const [m, setM] = useState(target);
  const [time, setTime] = useState(0);
  const reduced = useReducedMotionRef();
  const mRef = useRef(m);

  useEffect(() => {
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      if (reduced.current) {
        mRef.current = target;
        setM(target);
        setTime(0);
        return;
      }
      mRef.current += (target - mRef.current) * 0.12;
      setM(mRef.current);
      setTime((now - start) / 1000);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, reduced]);

  // Facial features as smooth functions of the mood value m (0 happy → 4 alarm).
  const k = m / 4;
  const lo = Math.min(3, Math.floor(m));
  const color = mix(BODY[lo], BODY[Math.min(4, lo + 1)], m - lo);
  const bob = Math.sin(time * (2.4 + k * 3)) * (3 - k * 2); // happy bounce, nervous jitter
  const tilt = Math.sin(time * 1.3) * (4 - k * 3);
  const smile = lerp(16, -12, Math.min(1, m / 3.2)); // mouth curve: + smile, − frown
  const mouthOpen = m > 3.2 ? (m - 3.2) * 10 : m < 0.6 ? (0.6 - m) * 8 : 0;
  const brow = lerp(-6, 14, k); // inner-brow lift (worry)
  const eyeH = lerp(7, 10, k) * (Math.sin(time * 0.9) > 0.985 ? 0.1 : 1); // blink
  const blush = Math.max(0, 1 - m * 0.7);
  const sweat = Math.max(0, m - 2.4);

  return (
    <div className="flex items-center gap-4">
      <svg
        viewBox="0 0 120 120"
        className="size-24 shrink-0 sm:size-28"
        role="img"
        aria-label={fillTemplate(t.mood.label, [t.mood.states[mood]])}
      >
        <defs>
          <radialGradient id="goody-shine" cx="35%" cy="25%" r="75%">
            <stop offset="0%" stopColor="#fff" stopOpacity="0.85" />
            <stop offset="45%" stopColor="#fff" stopOpacity="0.15" />
            <stop offset="100%" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
        </defs>
        <ellipse
          cx="60"
          cy="112"
          rx={30 - bob}
          ry="4"
          fill="rgb(24 50 75 / 0.12)"
        />
        <g transform={`translate(0 ${bob}) rotate(${tilt} 60 64)`}>
          {/* body: a rounded capsule */}
          <rect x="22" y="16" width="76" height="92" rx="38" fill={color} />
          <rect
            x="22"
            y="16"
            width="76"
            height="92"
            rx="38"
            fill="url(#goody-shine)"
          />
          <path
            d="M22 62 h76"
            stroke="rgb(255 255 255 / 0.35)"
            strokeWidth="2"
          />
          {/* cheeks */}
          <ellipse
            cx="38"
            cy="70"
            rx="7"
            ry="4"
            fill="#ff8fa3"
            opacity={blush * 0.55}
          />
          <ellipse
            cx="82"
            cy="70"
            rx="7"
            ry="4"
            fill="#ff8fa3"
            opacity={blush * 0.55}
          />
          {/* eyes */}
          <ellipse cx="46" cy="54" rx="5" ry={eyeH / 2 + 1} fill="#13253d" />
          <ellipse cx="74" cy="54" rx="5" ry={eyeH / 2 + 1} fill="#13253d" />
          <circle cx="47.5" cy={52 - eyeH / 6} r="1.6" fill="#fff" />
          <circle cx="75.5" cy={52 - eyeH / 6} r="1.6" fill="#fff" />
          {/* brows: inner ends lift as worry grows */}
          <path
            d={`M38 ${42 + brow * 0.1} L53 ${42 - brow * 0.45}`}
            stroke="#13253d"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d={`M82 ${42 + brow * 0.1} L67 ${42 - brow * 0.45}`}
            stroke="#13253d"
            strokeWidth="3"
            strokeLinecap="round"
          />
          {/* mouth */}
          <path
            d={`M46 ${76 - smile * 0.15} Q60 ${76 + smile} 74 ${76 - smile * 0.15} ${mouthOpen > 0.5 ? `Q60 ${76 + smile + mouthOpen * (smile > 0 ? -0.4 : 1)} 46 ${76 - smile * 0.15}Z` : ""}`}
            fill={mouthOpen > 0.5 ? "#13253d" : "none"}
            stroke="#13253d"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* sweat drop when things sound bad */}
          <path
            d="M92 34 q5 8 0 11 q-5 -3 0 -11z"
            fill="#8fd0ff"
            opacity={Math.min(1, sweat)}
          />
        </g>
      </svg>
      <p
        aria-live="polite"
        className="relative rounded-2xl rounded-bl-sm border border-line bg-canvas px-4 py-3 text-[1.05rem] font-medium shadow-soft"
      >
        <span className="block text-xs font-bold tracking-wider text-action uppercase">
          {t.mood.name}
        </span>
        {t.mood.lines[mood]}
      </p>
    </div>
  );
}
