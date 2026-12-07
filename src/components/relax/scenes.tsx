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

type Seed = { dir: [number, number, number]; free: boolean };
type Drifter = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  spin: number;
  angle: number;
  age: number;
  life: number;
  size: number;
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

/** Seeds spread evenly over a sphere (Fibonacci lattice): one per second of the session. */
function makeSeeds(count: number): Seed[] {
  const SEED_TOTAL = Math.max(2, count);
  const seeds: Seed[] = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < SEED_TOTAL; i++) {
    const y = 1 - (i / (SEED_TOTAL - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const a = golden * i;
    seeds.push({ dir: [Math.cos(a) * r, y, Math.sin(a) * r], free: false });
  }
  return seeds;
}

/**
 * A dandelion clock in slow 3D rotation. Every second while you breathe, one
 * seed lets go, drifts off on the breeze and dissolves into pixels.
 */
export function DandelionScene({ breath, still }: SceneProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const state = useRef({
    seeds: makeSeeds(60),
    drifters: [] as Drifter[],
    pixels: [] as Pixel[],
    bokeh: [] as { x: number; y: number; r: number; s: number; a: number }[],
  });

  useEffect(() => {
    // Soft out-of-focus lights in the background.
    state.current.bokeh = Array.from({ length: 26 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 0.01 + Math.random() * 0.05,
      s: 0.004 + Math.random() * 0.01,
      a: 0.04 + Math.random() * 0.1,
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

    // Background: deep night blue, light from the upper left.
    const bg = ctx.createRadialGradient(
      w * 0.32,
      h * 0.25,
      0,
      w * 0.5,
      h * 0.5,
      Math.max(w, h) * 0.85,
    );
    bg.addColorStop(0, "#1b3a66");
    bg.addColorStop(0.45, "#0b1d3a");
    bg.addColorStop(1, "#030914");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    for (const k of s.bokeh) {
      const x = ((k.x + (still ? 0 : t * k.s)) % 1.1) * w;
      const g = ctx.createRadialGradient(x, k.y * h, 0, x, k.y * h, k.r * unit);
      g.addColorStop(0, `rgba(170,210,255,${k.a})`);
      g.addColorStop(1, "rgba(170,210,255,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, k.y * h, k.r * unit, 0, Math.PI * 2);
      ctx.fill();
    }

    const level = b?.level ?? 0.5;
    const cx = w * 0.5;
    const cy = h * 0.42;
    const R = unit * 0.2 * (1 + level * 0.05);
    const yaw = still ? 0.6 : t * 0.12;
    const pitch = 0.32 + Math.sin(t * 0.21) * 0.05;
    const sway = still ? 0 : Math.sin(t * 0.5) * unit * 0.006;
    const focal = 3.2;

    // Stem: a gentle curve down to the bottom of the frame.
    const stem = ctx.createLinearGradient(cx, cy, cx, h);
    stem.addColorStop(0, "rgba(190,220,180,0.85)");
    stem.addColorStop(1, "rgba(60,90,70,0.2)");
    ctx.strokeStyle = stem;
    ctx.lineWidth = unit * 0.008;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(cx + sway, cy + R * 0.12);
    ctx.bezierCurveTo(
      cx + sway * 0.6 + unit * 0.02,
      cy + R * 1.6,
      cx - unit * 0.03,
      h * 0.82,
      cx - unit * 0.05,
      h + 4,
    );
    ctx.stroke();

    const project = (d: [number, number, number], radius: number) => {
      // rotate around y (yaw), then x (pitch)
      const x1 = d[0] * Math.cos(yaw) - d[2] * Math.sin(yaw);
      const z1 = d[0] * Math.sin(yaw) + d[2] * Math.cos(yaw);
      const y2 = d[1] * Math.cos(pitch) - z1 * Math.sin(pitch);
      const z2 = d[1] * Math.sin(pitch) + z1 * Math.cos(pitch);
      const p = focal / (focal + z2);
      return {
        x: cx + sway + x1 * radius * p,
        y: cy - y2 * radius * p,
        z: z2,
        p,
      };
    };

    // Release seeds until the head matches the timer (one per second).
    if (!still) {
      while (attached > wantLeft) {
        // pick a seed on the right-hand, wind-facing side
        let pick = -1;
        let best = -Infinity;
        s.seeds.forEach((seed, i) => {
          if (seed.free) return;
          const score =
            seed.dir[0] * Math.cos(yaw) -
            seed.dir[2] * Math.sin(yaw) +
            Math.random() * 0.9;
          if (score > best) {
            best = score;
            pick = i;
          }
        });
        if (pick === -1) break;
        const seed = s.seeds[pick];
        seed.free = true;
        attached--;
        const at = project(seed.dir, R * 1.05);
        s.drifters.push({
          x: at.x,
          y: at.y,
          vx: unit * (0.05 + Math.random() * 0.05),
          vy: -unit * (0.01 + Math.random() * 0.03),
          spin: (Math.random() - 0.5) * 1.2,
          angle: Math.random() * 6,
          age: 0,
          life: 3.2 + Math.random() * 2.5,
          size: unit * 0.022,
        });
      }
    }

    // Seeds on the head, far side first so near ones draw on top.
    const drawn = s.seeds
      .filter((seed) => !seed.free)
      .map((seed) => ({
        tip: project(seed.dir, R),
        base: project(seed.dir, R * 0.16),
      }))
      .sort((a, b2) => a.tip.z - b2.tip.z);
    for (const { tip, base } of drawn) {
      const depth = (1 - tip.z) / 2; // 0 far → 1 near
      ctx.strokeStyle = `rgba(235,242,255,${0.12 + depth * 0.35})`;
      ctx.lineWidth = Math.max(0.6, unit * 0.0012);
      ctx.beginPath();
      ctx.moveTo(base.x, base.y);
      ctx.lineTo(tip.x, tip.y);
      ctx.stroke();
      // the little parachute: a fan of fine hairs opening outward, with a soft glow
      const puff = unit * 0.03 * tip.p;
      const out = Math.atan2(tip.y - base.y, tip.x - base.x);
      ctx.strokeStyle = `rgba(245,249,255,${0.18 + depth * 0.5})`;
      ctx.beginPath();
      for (let k = -3; k <= 3; k++) {
        const a2 = out + k * 0.32;
        ctx.moveTo(tip.x, tip.y);
        ctx.lineTo(tip.x + Math.cos(a2) * puff, tip.y + Math.sin(a2) * puff);
      }
      ctx.stroke();
      const g = ctx.createRadialGradient(
        tip.x,
        tip.y,
        0,
        tip.x,
        tip.y,
        puff * 0.8,
      );
      g.addColorStop(0, `rgba(255,255,255,${0.25 + depth * 0.4})`);
      g.addColorStop(1, "rgba(220,235,255,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(tip.x, tip.y, puff * 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
    // receptacle
    ctx.fillStyle = "rgba(200,190,150,0.9)";
    ctx.beginPath();
    ctx.arc(cx + sway, cy, R * 0.12, 0, Math.PI * 2);
    ctx.fill();

    // Free seeds drift on the breeze (stronger while breathing out),
    // then dissolve into a scatter of pixels.
    const wind = 1 + (1 - level) * 0.8;
    s.drifters = s.drifters.filter((d) => {
      d.age += dt;
      d.vx += unit * 0.01 * wind * dt;
      d.vy += Math.sin(t * 1.7 + d.angle) * unit * 0.006 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.angle += d.spin * dt;
      const fade = Math.max(0, 1 - d.age / d.life);
      if (d.age > d.life * 0.55) {
        // shed pixels as it dissolves
        for (let i = 0; i < 3; i++) {
          s.pixels.push({
            x: d.x + (Math.random() - 0.5) * d.size * 2,
            y: d.y + (Math.random() - 0.5) * d.size * 2,
            vx: d.vx * 0.4 + (Math.random() - 0.3) * unit * 0.05,
            vy: (Math.random() - 0.6) * unit * 0.04,
            age: 0,
            life: 0.8 + Math.random() * 1.4,
            size: Math.max(1.5, unit * (0.002 + Math.random() * 0.004)),
          });
        }
      }
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(d.angle);
      ctx.globalAlpha = fade;
      ctx.strokeStyle = "rgba(240,246,255,0.8)";
      ctx.lineWidth = Math.max(0.6, unit * 0.0012);
      for (let i = 0; i < 9; i++) {
        const a = -Math.PI / 2 + (i - 4) * 0.28;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * d.size, Math.sin(a) * d.size);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, d.size * 1.1);
      ctx.stroke();
      ctx.restore();
      return d.age < d.life && d.x < w + 40;
    });
    ctx.globalAlpha = 1;
    s.pixels = s.pixels.filter((p) => {
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const a = Math.max(0, 1 - p.age / p.life);
      ctx.fillStyle = `rgba(225,238,255,${a * 0.85})`;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
      return p.age < p.life;
    });

    // Cinematic vignette.
    const v = ctx.createRadialGradient(
      w / 2,
      h / 2,
      unit * 0.35,
      w / 2,
      h / 2,
      Math.max(w, h) * 0.75,
    );
    v.addColorStop(0, "rgba(0,0,0,0)");
    v.addColorStop(1, "rgba(0,0,0,0.55)");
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
