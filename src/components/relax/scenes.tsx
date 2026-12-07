"use client";

import { useEffect, useRef, type RefObject } from "react";

/**
 * The three breathing scenes. Each one draws on a <canvas> and reads the
 * shared breath state every frame:
 *   level   0 → 1 as you breathe in, 1 → 0 as you breathe out
 *   running false while paused or before you press Begin
 *   elapsed / total  seconds into the session / session length
 * With Reduce Motion on, each scene draws one still frame.
 */
export type BreathState = {
  level: number;
  running: boolean;
  elapsed: number;
  total: number;
};
export type SceneProps = { breath: RefObject<BreathState>; still: boolean };

/** Size a canvas to its box at device resolution; returns CSS width/height. */
function fit(canvas: HTMLCanvasElement, maxDpr = 2) {
  const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
  const { width, height } = canvas.getBoundingClientRect();
  const w = Math.max(1, Math.round(width * dpr));
  const h = Math.max(1, Math.round(height * dpr));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  return { w, h, dpr };
}

/** Runs draw(t) every frame (or once when still). t is seconds. */
function useLoop(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  still: boolean,
  draw: (t: number, dt: number) => void,
) {
  const drawRef = useRef(draw);
  useEffect(() => {
    drawRef.current = draw;
  });
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let frame = 0;
    let last = performance.now();
    const start = last;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      drawRef.current((now - start) / 1000, dt);
      if (!still) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    const observer = new ResizeObserver(() => {
      if (still) requestAnimationFrame(tick);
    });
    observer.observe(canvas);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [canvasRef, still]);
}

/* ---------------------------------------------------------------- */
/* Dandelion                                                         */
/* ---------------------------------------------------------------- */

type Vec3 = [number, number, number];

/**
 * One seed, like a real dandelion's: a brown seed (achene) on the head,
 * a long thin stalk (beak), and a parachute (pappus) of fine hairs that
 * opens like an umbrella. `phi`/`theta` place each hair around the stalk.
 */
type Seed = {
  dir: Vec3;
  axis: Vec3; // the parachute's own direction, leaning a little off `dir`
  u: Vec3;
  v: Vec3;
  phi: number[];
  theta: number[];
  len: number[];
  reach: number;
  stalk: number; // how far out the parachute sits (stalks vary in length)
  free: boolean;
};
type Drifter = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  axis: Vec3; // which way the parachute points; it rights itself as it floats
  roll: number;
  spin: number;
  seed: Seed;
  scale: number;
  age: number;
  life: number;
};
type Pixel = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
};

const HAIRS = 26;
const norm = (a: Vec3): Vec3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

/** Two directions at right angles to `d`, to build the umbrella around it. */
function basis(d: Vec3): [Vec3, Vec3] {
  const helper: Vec3 = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const u = norm(cross(d, helper));
  return [u, cross(d, u)];
}

function makeSeed(dir: Vec3): Seed {
  // each parachute leans a little off the radial line, like a real head
  const lean = () => (Math.random() - 0.5) * 0.3;
  const axis = norm([dir[0] + lean(), dir[1] + lean(), dir[2] + lean()]);
  const [u, v] = basis(axis);
  const phi: number[] = [];
  const theta: number[] = [];
  const len: number[] = [];
  const turn = Math.random() * Math.PI * 2;
  for (let k = 0; k < HAIRS; k++) {
    phi.push(turn + (k / HAIRS) * Math.PI * 2 + (Math.random() - 0.5) * 0.45);
    theta.push(0.6 + Math.random() * 0.95); // 35–90° from the stalk
    len.push(0.7 + Math.random() * 0.45); // uneven hairs give a soft, fuzzy edge
  }
  return {
    dir,
    axis,
    u,
    v,
    phi,
    theta,
    len,
    reach: 0.9 + Math.random() * 0.25,
    stalk: 0.62 + Math.random() * 0.2,
    free: false,
  };
}

/**
 * Seeds spread evenly over the head (Fibonacci lattice), one per second of
 * the session. The bottom of the head, where the stem joins, stays bare.
 */
function makeSeeds(count: number): Seed[] {
  const total = Math.max(2, count);
  const golden = Math.PI * (3 - Math.sqrt(5));
  return Array.from({ length: total }, (_, i) => {
    const y = 1 - (i / (total - 1)) * 1.82; // 1 → -0.82
    const r = Math.sqrt(1 - y * y);
    const a = golden * i;
    const jitter = () => (Math.random() - 0.5) * 0.08;
    return makeSeed(
      norm([
        Math.cos(a) * r + jitter(),
        y + jitter(),
        Math.sin(a) * r + jitter(),
      ]),
    );
  });
}

/** Rotate a direction into camera space: around y (yaw), then x (pitch). */
function toCamera(d: Vec3, yaw: number, pitch: number): Vec3 {
  const x1 = d[0] * Math.cos(yaw) - d[2] * Math.sin(yaw);
  const z1 = d[0] * Math.sin(yaw) + d[2] * Math.cos(yaw);
  return [
    x1,
    d[1] * Math.cos(pitch) - z1 * Math.sin(pitch),
    d[1] * Math.sin(pitch) + z1 * Math.cos(pitch),
  ];
}

/** Paint the still parts of the background once per size: golden-hour sky, sun and soft grass. */
function paintBackdrop(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  if (!g) return c;
  const unit = Math.min(w, h);
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#0f2236");
  sky.addColorStop(0.38, "#2b4656");
  sky.addColorStop(0.66, "#a8774a");
  sky.addColorStop(0.8, "#5a5a34");
  sky.addColorStop(1, "#1c2614");
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  // the low sun, behind and to the left of the flower
  const sun = g.createRadialGradient(
    w * 0.24,
    h * 0.66,
    0,
    w * 0.24,
    h * 0.66,
    unit * 0.9,
  );
  sun.addColorStop(0, "rgba(255,226,160,0.95)");
  sun.addColorStop(0.08, "rgba(255,196,120,0.55)");
  sun.addColorStop(0.35, "rgba(240,150,80,0.18)");
  sun.addColorStop(1, "rgba(240,150,80,0)");
  g.fillStyle = sun;
  g.fillRect(0, 0, w, h);
  // out-of-focus meadow: blurred blades and far seed heads
  g.filter = `blur(${Math.round(unit * 0.012)}px)`;
  for (let i = 0; i < 90; i++) {
    const x = Math.random() * w;
    const top = h * (0.68 + Math.random() * 0.22);
    const lean = (Math.random() - 0.5) * unit * 0.08;
    g.strokeStyle = `rgba(${30 + Math.random() * 40},${45 + Math.random() * 40},${20 + Math.random() * 20},${0.5 + Math.random() * 0.4})`;
    g.lineWidth = unit * (0.006 + Math.random() * 0.012);
    g.beginPath();
    g.moveTo(x, h + 10);
    g.quadraticCurveTo(x + lean * 0.3, (h + top) / 2, x + lean, top);
    g.stroke();
  }
  for (let i = 0; i < 5; i++) {
    const x = w * (0.55 + Math.random() * 0.45);
    const y = h * (0.6 + Math.random() * 0.15);
    const r = unit * (0.03 + Math.random() * 0.03);
    const puff = g.createRadialGradient(x, y, 0, x, y, r);
    puff.addColorStop(0, "rgba(255,240,215,0.25)");
    puff.addColorStop(0.75, "rgba(255,235,205,0.16)");
    puff.addColorStop(1, "rgba(255,235,205,0)");
    g.fillStyle = puff;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  g.filter = "none";
  return c;
}

/**
 * A dandelion seed head, backlit by a low sun, turning slowly in 3D.
 * Every second while you breathe, one seed lets go, rights itself under
 * its parachute, drifts off on the breeze and dissolves into pixels.
 */
export function DandelionScene({ breath, still }: SceneProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const state = useRef({
    seeds: [] as Seed[],
    drifters: [] as Drifter[],
    pixels: [] as Pixel[],
    bokeh: [] as {
      x: number;
      y: number;
      r: number;
      s: number;
      a: number;
      warm: boolean;
    }[],
    backdrop: null as HTMLCanvasElement | null,
  });

  useEffect(() => {
    // Soft lens bokeh drifting through the light.
    state.current.bokeh = Array.from({ length: 22 }, () => ({
      x: Math.random(),
      y: 0.15 + Math.random() * 0.6,
      r: 0.012 + Math.random() * 0.045,
      s: 0.002 + Math.random() * 0.006,
      a: 0.05 + Math.random() * 0.12,
      warm: Math.random() < 0.7,
    }));
  }, []);

  useLoop(canvasRef, still, (t, dt) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const { w, h } = fit(canvas);
    const b = breath.current;
    const s = state.current;
    const unit = Math.min(w, h);

    // One seed per second of the session; a new session grows a full head.
    const total = b?.total ?? 60;
    const elapsed = Math.floor(b?.elapsed ?? 0);
    if (
      s.seeds.length !== total ||
      (elapsed === 0 && s.seeds.some((seed) => seed.free))
    )
      s.seeds = makeSeeds(total);
    const wantLeft = total - Math.min(total, elapsed);
    let attached = s.seeds.filter((seed) => !seed.free).length;

    if (!s.backdrop || s.backdrop.width !== w || s.backdrop.height !== h)
      s.backdrop = paintBackdrop(w, h);
    ctx.drawImage(s.backdrop, 0, 0);
    for (const k of s.bokeh) {
      const x = ((k.x + (still ? 0 : t * k.s)) % 1.1) * w;
      const y = k.y * h;
      const r = k.r * unit;
      const g = ctx.createRadialGradient(x, y, r * 0.2, x, y, r);
      const c = k.warm ? "255,214,150" : "190,220,255";
      g.addColorStop(0, `rgba(${c},${k.a * 0.6})`);
      g.addColorStop(0.85, `rgba(${c},${k.a})`); // real bokeh has a brighter rim
      g.addColorStop(1, `rgba(${c},0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    const level = b?.level ?? 0.5;
    const cx = w * 0.56;
    const cy = h * 0.4;
    const R = unit * 0.22;
    const yaw = still ? 0.6 : t * 0.1;
    const pitch = 0.28 + (still ? 0 : Math.sin(t * 0.21) * 0.05);
    const sway = still
      ? 0
      : Math.sin(t * 0.45) * unit * 0.008 + Math.sin(t * 1.3) * unit * 0.002;
    const focal = 3.4;
    const hx = cx + sway;
    // parachutes open a touch as you breathe in
    const open = 0.94 + level * 0.06;
    const screen = (c: Vec3, scale: number) => {
      const p = focal / (focal + c[2]);
      return { x: hx + c[0] * scale * p, y: cy - c[1] * scale * p, p };
    };

    // Stem: a hollow, tapering green stalk lit from the left.
    const base = screen(toCamera([0, -0.16, 0], yaw, pitch), R);
    const pts: { x: number; y: number }[] = [];
    for (let i = 0; i <= 24; i++) {
      const k = i / 24;
      const x0 =
        base.x +
        (cx - unit * 0.07 - base.x) * k * k +
        Math.sin(k * 2.6) * unit * 0.025 +
        sway * (1 - k) * 0.3;
      pts.push({ x: x0, y: base.y + (h + 10 - base.y) * k });
    }
    const width = (k: number) => unit * (0.006 + k * 0.007);
    ctx.beginPath();
    pts.forEach((pt, i) =>
      i
        ? ctx.lineTo(pt.x - width(i / 24), pt.y)
        : ctx.moveTo(pt.x - width(0), pt.y),
    );
    for (let i = 24; i >= 0; i--)
      ctx.lineTo(pts[i].x + width(i / 24), pts[i].y);
    ctx.closePath();
    const stemFill = ctx.createLinearGradient(0, base.y, 0, h);
    stemFill.addColorStop(0, "rgba(150,170,105,0.95)");
    stemFill.addColorStop(1, "rgba(60,82,40,0.9)");
    ctx.fillStyle = stemFill;
    ctx.fill();
    ctx.strokeStyle = "rgba(255,226,170,0.55)"; // sunlit edge
    ctx.lineWidth = Math.max(1, unit * 0.0016);
    ctx.beginPath();
    pts.forEach((pt, i) =>
      i
        ? ctx.lineTo(pt.x - width(i / 24) * 0.7, pt.y)
        : ctx.moveTo(pt.x - width(0) * 0.7, pt.y),
    );
    ctx.stroke();

    // Release seeds until the head matches the timer (one per second),
    // taking ones on the side the breeze blows from.
    if (!still) {
      while (attached > wantLeft) {
        let pick = -1;
        let best = -Infinity;
        s.seeds.forEach((seed, i) => {
          if (seed.free) return;
          const score = toCamera(seed.dir, yaw, pitch)[0] + Math.random() * 0.9;
          if (score > best) {
            best = score;
            pick = i;
          }
        });
        if (pick === -1) break;
        const seed = s.seeds[pick];
        seed.free = true;
        attached--;
        const c = toCamera(seed.dir, yaw, pitch);
        const at = screen([c[0] * 0.8, c[1] * 0.8, c[2] * 0.8], R);
        s.drifters.push({
          x: at.x,
          y: at.y,
          vx: unit * (0.03 + Math.random() * 0.04),
          vy: -unit * (0.005 + Math.random() * 0.02),
          axis: c,
          roll: 0,
          spin: (Math.random() - 0.5) * 0.8,
          seed,
          scale: R * at.p,
          age: 0,
          life: 4 + Math.random() * 3,
        });
      }
    }

    const fullness = attached / Math.max(1, total);
    // The soft glow of thousands of backlit hairs, fading as the head empties.
    const halo = ctx.createRadialGradient(hx, cy, R * 0.2, hx, cy, R * 1.3);
    halo.addColorStop(0, `rgba(255,244,220,${0.06 * fullness})`);
    halo.addColorStop(0.6, `rgba(255,240,210,${0.1 * fullness})`);
    halo.addColorStop(0.78, `rgba(255,232,190,${0.07 * fullness})`);
    halo.addColorStop(1, "rgba(255,232,190,0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(hx, cy, R * 1.3, 0, Math.PI * 2);
    ctx.fill();

    // Draw hairs in batches by brightness (far half first, then near half).
    const BUCKETS = 10;
    const hairWidth = Math.max(0.5, unit * 0.0007);
    const drawSeeds = (near: boolean) => {
      const hairs = Array.from({ length: BUCKETS }, () => new Path2D());
      const stalks = new Path2D();
      for (const seed of s.seeds) {
        if (seed.free) continue;
        const d = toCamera(seed.dir, yaw, pitch);
        if (d[2] < 0 !== near) continue;
        const rim = 1 - Math.abs(d[2]); // edge of the ball, where backlight glows
        const side = Math.max(0, -d[0] * 0.6 + d[1] * 0.55);
        const depth = near ? 1 : 0.55;
        const bright = Math.min(1, (0.16 + rim * 0.42 + side * 0.3) * depth);
        const bucket =
          hairs[Math.min(BUCKETS - 1, Math.floor(bright * BUCKETS))];
        const stalkTop = screen(
          [d[0] * seed.stalk, d[1] * seed.stalk, d[2] * seed.stalk],
          R,
        );
        const foot = screen([d[0] * 0.3, d[1] * 0.3, d[2] * 0.3], R);
        stalks.moveTo(foot.x, foot.y);
        stalks.lineTo(stalkTop.x, stalkTop.y);
        const ax = toCamera(seed.axis, yaw, pitch);
        const u = toCamera(seed.u, yaw, pitch);
        const v = toCamera(seed.v, yaw, pitch);
        const len = 0.3 * seed.reach;
        for (let k = 0; k < HAIRS; k++) {
          const th = seed.theta[k] * open;
          const cp = Math.cos(seed.phi[k]);
          const sp = Math.sin(seed.phi[k]);
          const dirAt = (angle: number, r: number): Vec3 => {
            const ct = Math.cos(angle);
            const st = Math.sin(angle);
            return [
              d[0] * seed.stalk +
                (ax[0] * ct + (u[0] * cp + v[0] * sp) * st) * r,
              d[1] * seed.stalk +
                (ax[1] * ct + (u[1] * cp + v[1] * sp) * st) * r,
              d[2] * seed.stalk +
                (ax[2] * ct + (u[2] * cp + v[2] * sp) * st) * r,
            ];
          };
          const l = len * seed.len[k];
          const mid = screen(dirAt(th * 0.7, l * 0.55), R); // hairs curve up a little
          const tip = screen(dirAt(th, l), R);
          bucket.moveTo(stalkTop.x, stalkTop.y);
          bucket.quadraticCurveTo(mid.x, mid.y, tip.x, tip.y);
        }
      }
      ctx.lineCap = "round";
      ctx.strokeStyle = near
        ? "rgba(236,226,200,0.55)"
        : "rgba(200,190,170,0.3)";
      ctx.lineWidth = hairWidth * 0.9;
      ctx.stroke(stalks);
      ctx.lineWidth = hairWidth;
      hairs.forEach((path, i) => {
        ctx.strokeStyle = `rgba(255,248,232,${((i + 0.5) / BUCKETS).toFixed(2)})`;
        ctx.stroke(path);
      });
    };

    drawSeeds(false);
    // The core: brown seeds packed on a pitted receptacle.
    const core = ctx.createRadialGradient(
      hx - R * 0.05,
      cy - R * 0.05,
      0,
      hx,
      cy,
      R * 0.3,
    );
    core.addColorStop(0, `rgba(120,100,70,${0.3 + 0.45 * fullness})`);
    core.addColorStop(0.55, `rgba(96,78,52,${0.22 + 0.35 * fullness})`);
    core.addColorStop(1, "rgba(80,64,42,0)");
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(hx, cy, R * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(178,162,124,0.9)";
    ctx.beginPath();
    ctx.ellipse(hx, cy + R * 0.02, R * 0.11, R * 0.09, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(120,96,60,0.8)";
    for (let i = 0; i < 18; i++) {
      const a = i * 2.4;
      const r = R * 0.1 * Math.sqrt((i + 0.5) / 18);
      ctx.beginPath();
      ctx.arc(
        hx + Math.cos(a) * r,
        cy + R * 0.02 + Math.sin(a) * r * 0.85,
        Math.max(0.8, R * 0.008),
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
    // achenes: short brown seeds pointing out of the core
    ctx.strokeStyle = "rgba(122,92,54,0.9)";
    ctx.lineWidth = Math.max(1, unit * 0.0024);
    ctx.beginPath();
    for (const seed of s.seeds) {
      if (seed.free) continue;
      const d = toCamera(seed.dir, yaw, pitch);
      if (d[2] > 0.2) continue;
      const a0 = screen([d[0] * 0.12, d[1] * 0.12, d[2] * 0.12], R);
      const a1 = screen([d[0] * 0.3, d[1] * 0.3, d[2] * 0.3], R);
      ctx.moveTo(a0.x, a0.y);
      ctx.lineTo(a1.x, a1.y);
    }
    ctx.stroke();
    drawSeeds(true);

    // Free seeds: each parachute rights itself and rides the breeze
    // (stronger while you breathe out), then dissolves into pixels.
    const wind = 1 + (1 - level) * 0.8;
    s.drifters = s.drifters.filter((d) => {
      d.age += dt;
      d.vx += unit * 0.008 * wind * dt;
      d.vy += (Math.sin(t * 1.3 + d.roll * 3) * 0.006 - 0.002) * unit * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.roll += d.spin * dt;
      const up: Vec3 = norm([
        Math.sin(t * 0.9 + d.life) * 0.25,
        1,
        Math.cos(t * 0.7 + d.life) * 0.25,
      ]);
      const k = Math.min(1, dt * 1.4);
      d.axis = norm([
        d.axis[0] + (up[0] - d.axis[0]) * k,
        d.axis[1] + (up[1] - d.axis[1]) * k,
        d.axis[2] + (up[2] - d.axis[2]) * k,
      ]);
      const fade = Math.max(
        0,
        1 - Math.max(0, d.age - d.life * 0.45) / (d.life * 0.55),
      );
      if (d.age > d.life * 0.5 && Math.random() < 0.8) {
        for (let i = 0; i < 2; i++) {
          s.pixels.push({
            x: d.x + (Math.random() - 0.5) * d.scale * 0.5,
            y: d.y + (Math.random() - 0.5) * d.scale * 0.4,
            vx: d.vx * 0.4 + (Math.random() - 0.3) * unit * 0.05,
            vy: (Math.random() - 0.6) * unit * 0.04,
            age: 0,
            life: 0.8 + Math.random() * 1.4,
            size: Math.max(1.5, unit * (0.002 + Math.random() * 0.003)),
          });
        }
      }
      // parachute hairs around the axis, plus the stalk and seed hanging below
      const [u0, v0] = basis(d.axis);
      const cr = Math.cos(d.roll);
      const sr = Math.sin(d.roll);
      const u: Vec3 = [
        u0[0] * cr + v0[0] * sr,
        u0[1] * cr + v0[1] * sr,
        u0[2] * cr + v0[2] * sr,
      ];
      const v = cross(d.axis, u);
      const len = 0.3 * d.seed.reach * d.scale;
      ctx.globalAlpha = fade;
      ctx.strokeStyle = "rgba(255,248,232,0.85)";
      ctx.lineWidth = hairWidth;
      ctx.beginPath();
      for (let k2 = 0; k2 < HAIRS; k2++) {
        const th = d.seed.theta[k2];
        const cp = Math.cos(d.seed.phi[k2]);
        const sp = Math.sin(d.seed.phi[k2]);
        const at = (angle: number, r: number) => {
          const ct = Math.cos(angle);
          const st = Math.sin(angle);
          return {
            x: d.x + (d.axis[0] * ct + (u[0] * cp + v[0] * sp) * st) * r,
            y: d.y - (d.axis[1] * ct + (u[1] * cp + v[1] * sp) * st) * r,
          };
        };
        const l = len * d.seed.len[k2];
        const mid = at(th * 0.7, l * 0.55);
        const tip = at(th, l);
        ctx.moveTo(d.x, d.y);
        ctx.quadraticCurveTo(mid.x, mid.y, tip.x, tip.y);
      }
      ctx.stroke();
      const stalkEnd = {
        x: d.x - d.axis[0] * d.scale * 0.44,
        y: d.y + d.axis[1] * d.scale * 0.44,
      };
      ctx.strokeStyle = "rgba(236,226,200,0.7)";
      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(stalkEnd.x, stalkEnd.y);
      ctx.stroke();
      ctx.strokeStyle = "rgba(122,92,54,0.95)";
      ctx.lineWidth = Math.max(1, unit * 0.0024);
      ctx.beginPath();
      ctx.moveTo(stalkEnd.x, stalkEnd.y);
      ctx.lineTo(
        stalkEnd.x - d.axis[0] * d.scale * 0.16,
        stalkEnd.y + d.axis[1] * d.scale * 0.16,
      );
      ctx.stroke();
      ctx.globalAlpha = 1;
      return d.age < d.life && d.x < w + 60;
    });
    s.pixels = s.pixels.filter((p) => {
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const a = Math.max(0, 1 - p.age / p.life);
      ctx.fillStyle = `rgba(255,240,215,${a * 0.85})`;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
      return p.age < p.life;
    });

    // Warm light leak and a cinematic vignette.
    const leak = ctx.createRadialGradient(
      w * 0.24,
      h * 0.66,
      0,
      w * 0.24,
      h * 0.66,
      unit * 0.5,
    );
    leak.addColorStop(0, "rgba(255,210,140,0.18)");
    leak.addColorStop(1, "rgba(255,210,140,0)");
    ctx.fillStyle = leak;
    ctx.fillRect(0, 0, w, h);
    const vig = ctx.createRadialGradient(
      w / 2,
      h / 2,
      unit * 0.35,
      w / 2,
      h / 2,
      Math.max(w, h) * 0.75,
    );
    vig.addColorStop(0, "rgba(0,0,0,0)");
    vig.addColorStop(1, "rgba(0,0,0,0.55)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  });

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="absolute inset-0 size-full"
    />
  );
}

/* ---------------------------------------------------------------- */
/* Glass orb (WebGL)                                                 */
/* ---------------------------------------------------------------- */

const ORB_VERTEX = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;

// A ray-marched liquid sphere: the surface ripples slowly, it swells as you
// breathe in, and light bends through it like glass.
const ORB_FRAGMENT = `
precision highp float;
uniform vec2 res; uniform float t; uniform float breath;
float wob(vec3 p){
  return sin(p.x*3.1+t*0.7)*sin(p.y*2.7+t*0.9)*sin(p.z*3.3+t*0.5)*0.06
       + sin(p.x*7.0-t*1.1+p.y*5.0)*0.012;
}
float map(vec3 p){ return length(p) - (0.62 + breath*0.12) - wob(p); }
vec3 normalAt(vec3 p){
  vec2 e = vec2(0.002, 0.0);
  return normalize(vec3(map(p+e.xyy)-map(p-e.xyy), map(p+e.yxy)-map(p-e.yxy), map(p+e.yyx)-map(p-e.yyx)));
}
vec3 sky(vec3 d){
  float g = 0.5 + 0.5*d.y;
  vec3 c = mix(vec3(0.01,0.03,0.08), vec3(0.08,0.18,0.36), g);
  c += vec3(0.55,0.75,1.0) * pow(max(dot(d, normalize(vec3(-0.5,0.6,0.6))),0.0), 24.0) * 1.4;
  c += vec3(0.95,0.75,0.55) * pow(max(dot(d, normalize(vec3(0.7,-0.2,0.5))),0.0), 10.0) * 0.25;
  return c;
}
void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5*res) / min(res.x, res.y);
  vec3 ro = vec3(0.0, 0.0, 2.6);
  vec3 rd = normalize(vec3(uv, -1.45));
  float d = 0.0; float hit = 0.0;
  for(int i=0;i<64;i++){
    vec3 p = ro + rd*d;
    float m = map(p);
    if(m < 0.001){ hit = 1.0; break; }
    d += m*0.9;
    if(d > 6.0) break;
  }
  // background: soft glow behind the orb
  vec3 col = mix(vec3(0.012,0.03,0.07), vec3(0.04,0.1,0.22), smoothstep(1.2, 0.0, length(uv)));
  col += vec3(0.25,0.45,0.8) * (0.08 + breath*0.06) / (0.15 + dot(uv,uv)*3.0);
  if(hit > 0.5){
    vec3 p = ro + rd*d;
    vec3 n = normalAt(p);
    float fres = pow(1.0 - max(dot(n, -rd), 0.0), 3.0);
    vec3 refl = sky(reflect(rd, n));
    vec3 refr = sky(refract(rd, n, 0.75));
    vec3 inner = mix(vec3(0.35,0.62,1.0), vec3(0.75,0.9,1.0), 0.5+0.5*sin(t*0.4+p.y*3.0));
    col = mix(refr*1.2 + inner*0.18, refl, fres*0.85);
    col += vec3(0.6,0.8,1.0) * fres * 0.5;
    col += vec3(1.0) * pow(max(dot(reflect(rd,n), normalize(vec3(-0.5,0.6,0.6))),0.0), 60.0);
  }
  col *= 1.0 - 0.35*dot(uv,uv);
  col = pow(col, vec3(0.9));
  gl_FragColor = vec4(col, 1.0);
}`;

export function OrbScene({ breath, still }: SceneProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const glRef = useRef<{
    gl: WebGLRenderingContext;
    uRes: WebGLUniformLocation | null;
    uT: WebGLUniformLocation | null;
    uB: WebGLUniformLocation | null;
  } | null>(null);
  const eased = useRef(0.4);

  useEffect(() => {
    const canvas = canvasRef.current;
    const gl = canvas?.getContext("webgl", {
      antialias: false,
      premultipliedAlpha: false,
    });
    if (!canvas || !gl) return;
    const compile = (type: number, source: string) => {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      return shader;
    };
    const program = gl.createProgram()!;
    gl.attachShader(program, compile(gl.VERTEX_SHADER, ORB_VERTEX));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, ORB_FRAGMENT));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      gl.STATIC_DRAW,
    );
    const loc = gl.getAttribLocation(program, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    glRef.current = {
      gl,
      uRes: gl.getUniformLocation(program, "res"),
      uT: gl.getUniformLocation(program, "t"),
      uB: gl.getUniformLocation(program, "breath"),
    };
    return () => {
      glRef.current = null;
    };
  }, []);

  useLoop(canvasRef, still, (t, dt) => {
    const canvas = canvasRef.current;
    const g = glRef.current;
    if (!canvas || !g) return;
    const { w, h } = fit(canvas, 1.5);
    const target = breath.current?.level ?? 0.4;
    eased.current += (target - eased.current) * Math.min(1, dt * 4);
    g.gl.viewport(0, 0, w, h);
    g.gl.uniform2f(g.uRes, w, h);
    g.gl.uniform1f(g.uT, still ? 4 : t);
    g.gl.uniform1f(g.uB, eased.current);
    g.gl.drawArrays(g.gl.TRIANGLES, 0, 3);
  });

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="absolute inset-0 size-full bg-[#030914]"
    />
  );
}

/* ---------------------------------------------------------------- */
/* Night tide                                                        */
/* ---------------------------------------------------------------- */

export function TideScene({ breath, still }: SceneProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stars = useRef<{ x: number; y: number; r: number; p: number }[]>([]);
  const eased = useRef(0.4);
  useEffect(() => {
    stars.current = Array.from({ length: 140 }, () => ({
      x: Math.random(),
      y: Math.random() * 0.5,
      r: Math.random() * 1.3 + 0.3,
      p: Math.random() * 6,
    }));
  }, []);

  useLoop(canvasRef, still, (t, dt) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const { w, h, dpr } = fit(canvas);
    const target = breath.current?.level ?? 0.4;
    eased.current += (target - eased.current) * Math.min(1, dt * 3);
    const level = eased.current;
    const time = still ? 3 : t;

    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#020611");
    sky.addColorStop(0.55, "#0c2244");
    sky.addColorStop(1, "#163a6a");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    for (const s of stars.current) {
      ctx.fillStyle = `rgba(230,240,255,${0.35 + 0.4 * Math.sin(time * 1.3 + s.p) ** 2})`;
      ctx.beginPath();
      ctx.arc(s.x * w, s.y * h, s.r * dpr, 0, Math.PI * 2);
      ctx.fill();
    }
    // moon and glow
    const mx = w * 0.68;
    const my = h * 0.24;
    const mr = Math.min(w, h) * 0.06;
    const glow = ctx.createRadialGradient(mx, my, mr * 0.5, mx, my, mr * 6);
    glow.addColorStop(0, "rgba(210,230,255,0.35)");
    glow.addColorStop(1, "rgba(210,230,255,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#eef5ff";
    ctx.beginPath();
    ctx.arc(mx, my, mr, 0, Math.PI * 2);
    ctx.fill();

    // Waves rise with the in-breath and settle on the out-breath.
    const horizon = h * (0.6 - level * 0.07);
    const layers = 6;
    for (let i = 0; i < layers; i++) {
      const depth = i / (layers - 1); // 0 = far, 1 = near
      const base = horizon + depth * depth * (h - horizon) * 0.85;
      const amp = h * (0.006 + depth * 0.03) * (0.7 + level * 0.6);
      const speed = 0.25 + depth * 0.5;
      const grad = ctx.createLinearGradient(0, base - amp * 2, 0, h);
      grad.addColorStop(
        0,
        `rgba(${40 + depth * 50},${90 + depth * 80},${160 + depth * 70},${0.55 + depth * 0.35})`,
      );
      grad.addColorStop(1, "rgba(4,14,32,0.95)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 6 * dpr) {
        const u = x / w;
        const y =
          base +
          Math.sin(u * (6 + depth * 4) + time * speed + i) * amp +
          Math.sin(u * (13 + i) - time * speed * 1.7) * amp * 0.35;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
      // moonlight glints on the crest
      ctx.strokeStyle = `rgba(225,238,255,${0.08 + depth * 0.18})`;
      ctx.lineWidth = dpr;
      ctx.beginPath();
      for (
        let x = mx - w * (0.05 + depth * 0.12);
        x <= mx + w * (0.05 + depth * 0.12);
        x += 4 * dpr
      ) {
        const u = x / w;
        const y =
          base +
          Math.sin(u * (6 + depth * 4) + time * speed + i) * amp +
          Math.sin(u * (13 + i) - time * speed * 1.7) * amp * 0.35;
        ctx.moveTo(x, y + 1);
        ctx.lineTo(x + 2 * dpr, y + 1);
      }
      ctx.stroke();
    }
    const v = ctx.createRadialGradient(
      w / 2,
      h / 2,
      Math.min(w, h) * 0.3,
      w / 2,
      h / 2,
      Math.max(w, h) * 0.75,
    );
    v.addColorStop(0, "rgba(0,0,0,0)");
    v.addColorStop(1, "rgba(0,0,0,0.5)");
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, w, h);
  });

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="absolute inset-0 size-full"
    />
  );
}
