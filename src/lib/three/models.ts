/**
 * Realistic 3D packaging for Goodson, built with three.js.
 * Used by the home-page scroll scene and by the product studio that renders
 * every product photo, so both share one look: glossy white packaging with
 * baby-blue and navy labels. Browser only (it draws labels on a <canvas>).
 */
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

export const PALETTE = {
  navy: "#0e2235",
  ink: "#18324b",
  action: "#1f6fa8",
  baby: "#a9d8f5",
  sky: "#d9eefb",
  white: "#f7fafc",
} as const;

export type PackKind =
  "bottle" | "syrup" | "dropper" | "spray" | "tube" | "jar" | "box";

export type LabelSpec = {
  brand: string;
  title: string;
  sub?: string;
  count?: string;
  /** Small tag such as "Rx" or "Pain reliever". */
  tag?: string;
  accent?: "baby" | "blue" | "navy";
};

/* ------------------------------------------------------------------ */
/* Label art                                                            */
/* ------------------------------------------------------------------ */

const SANS = '"Inter", "Helvetica Neue", Arial, sans-serif';
const SERIF = '"Fraunces", Georgia, serif';

function wrap(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/** Fit `text` to the box: shrink the font until it wraps into `maxLines`. */
function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
  start: number,
  weight: number,
  family = SANS,
) {
  let size = start;
  for (; size > 12; size -= 2) {
    ctx.font = `${weight} ${size}px ${family}`;
    const lines = wrap(ctx, text, maxWidth);
    if (
      lines.length <= maxLines &&
      lines.every((l) => ctx.measureText(l).width <= maxWidth)
    )
      return { size, lines };
  }
  ctx.font = `${weight} ${size}px ${family}`;
  return { size, lines: wrap(ctx, text, maxWidth).slice(0, maxLines) };
}

const ACCENTS = {
  baby: PALETTE.baby,
  blue: PALETTE.action,
  navy: PALETTE.navy,
} as const;

/**
 * Paint a product label. `w`×`h` is the printable face and `safe` is the
 * fraction of the width that faces the camera (curved labels use less, so
 * nothing is cut off where the label wraps around). The layout is the same
 * for every product so the catalog reads as one family: brand on top, a
 * colored rule, the product name, dose, and the count at the bottom. Text
 * shrinks until it all fits.
 */
export function paintLabel(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  spec: LabelSpec,
  safe = 0.82,
) {
  const accent = ACCENTS[spec.accent ?? "blue"];
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(1, "#eaf4fb");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  const innerW = w * safe;
  const bandH = h * 0.2;
  const footH = h * 0.14;
  const ruleH = h * 0.022;

  // top navy band with the brand: serif first word, small sans for the rest
  ctx.fillStyle = PALETTE.navy;
  ctx.fillRect(0, 0, w, bandH);
  const parts = spec.brand.split(" ");
  const main = parts[0];
  const rest = parts.slice(1).join(" ");
  let size = bandH * 0.52;
  const measure = (sz: number) => {
    ctx.font = `600 ${sz}px ${SERIF}`;
    const m = ctx.measureText(main).width;
    ctx.font = `600 ${sz * 0.55}px ${SANS}`;
    const r = rest ? ctx.measureText(rest).width + sz * 0.25 : 0;
    return { m, total: m + r };
  };
  while (measure(size).total > innerW && size > 10) size -= 2;
  const { m, total } = measure(size);
  const startX = w / 2 - total / 2;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffffff";
  ctx.font = `600 ${size}px ${SERIF}`;
  ctx.fillText(main, startX, bandH * 0.52);
  if (rest) {
    ctx.fillStyle = PALETTE.baby;
    ctx.font = `600 ${size * 0.55}px ${SANS}`;
    ctx.fillText(rest, startX + m + size * 0.25, bandH * 0.56);
  }
  ctx.fillStyle = accent;
  ctx.fillRect(0, bandH, w, ruleH);

  // body copy: shrink everything together until it fits between the band and footer
  const top = bandH + ruleH;
  const room = h - footH - top;
  type Block = { lines: string[]; size: number; weight: number; color: string };
  let blocks: Block[] = [];
  let used = Infinity;
  let k = 1;
  let tagSize = 0;
  for (; k > 0.25; k -= 0.05) {
    blocks = [];
    const t = fitText(ctx, spec.title, innerW, 3, h * 0.19 * k, 700);
    blocks.push({
      lines: t.lines,
      size: t.size,
      weight: 700,
      color: PALETTE.ink,
    });
    if (spec.sub) {
      const sub = fitText(ctx, spec.sub, innerW, 2, h * 0.1 * k, 600);
      blocks.push({
        lines: sub.lines,
        size: sub.size,
        weight: 600,
        color: accent === ACCENTS.baby ? PALETTE.action : accent,
      });
    }
    tagSize = spec.tag ? h * 0.048 * k : 0;
    used =
      blocks.reduce(
        (sum, b, i) =>
          sum +
          b.lines.length * b.size * 1.12 +
          (i < blocks.length - 1 || spec.tag ? b.size * 0.3 : 0),
        0,
      ) + (spec.tag ? tagSize * 1.9 : 0);
    if (used <= room * 0.9) break;
  }
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  let cy = top + (room - used) / 2;
  blocks.forEach((block, i) => {
    ctx.fillStyle = block.color;
    ctx.font = `${block.weight} ${block.size}px ${SANS}`;
    for (const line of block.lines) {
      ctx.fillText(line, w / 2, cy + block.size * 0.88);
      cy += block.size * 1.12;
    }
    if (i < blocks.length - 1 || spec.tag) cy += block.size * 0.3;
  });
  if (spec.tag) {
    ctx.font = `600 ${tagSize}px ${SANS}`;
    const tw = Math.min(
      innerW,
      ctx.measureText(spec.tag).width + tagSize * 1.6,
    );
    const th = tagSize * 1.9;
    ctx.fillStyle = PALETTE.sky;
    ctx.beginPath();
    ctx.roundRect(w / 2 - tw / 2, cy, tw, th, th / 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.action;
    ctx.textBaseline = "middle";
    ctx.fillText(spec.tag, w / 2, cy + th / 2 + 1);
  }

  // footer band: count
  ctx.textBaseline = "middle";
  ctx.fillStyle = accent;
  ctx.fillRect(0, h - footH, w, footH);
  ctx.fillStyle = accent === ACCENTS.baby ? PALETTE.navy : "#ffffff";
  const foot = fitText(
    ctx,
    spec.count ?? "Pharmacy quality · Cumming, GA",
    innerW,
    1,
    footH * 0.42,
    600,
  );
  ctx.font = `600 ${foot.size}px ${SANS}`;
  ctx.fillText(foot.lines[0], w / 2, h - footH / 2 + 1);
}

function labelTexture(
  spec: LabelSpec,
  aspect: number,
  safe = 0.82,
): THREE.CanvasTexture {
  const h = 760;
  const w = Math.round(h * aspect);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  paintLabel(ctx, w, h, spec, safe);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/* ------------------------------------------------------------------ */
/* Materials                                                            */
/* ------------------------------------------------------------------ */

function plastic(color: string, roughness = 0.38) {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness,
    metalness: 0,
    clearcoat: 0.6,
    clearcoatRoughness: 0.22,
    sheen: 0.2,
  });
}

function ribbedBump(stripes = 56): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 8;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#808080";
  ctx.fillRect(0, 0, 1024, 8);
  const step = 1024 / stripes;
  for (let i = 0; i < stripes; i++) {
    const g = ctx.createLinearGradient(i * step, 0, (i + 1) * step, 0);
    g.addColorStop(0, "#000");
    g.addColorStop(0.5, "#fff");
    g.addColorStop(1, "#000");
    ctx.fillStyle = g;
    ctx.fillRect(i * step, 0, step, 8);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

/** A lathe made from (radius, height) pairs. */
function lathe(points: [number, number][], segments = 96) {
  return new THREE.LatheGeometry(
    points.map(([r, y]) => new THREE.Vector2(r, y)),
    segments,
  );
}

/** Quarter-circle corner points from (r0,y0) bending to (r1,y1). */
function arc(
  cx: number,
  cy: number,
  radius: number,
  from: number,
  to: number,
  steps = 8,
): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const a = from + ((to - from) * i) / steps;
    out.push([cx + Math.cos(a) * radius, cy + Math.sin(a) * radius]);
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Pill bottle                                                          */
/* ------------------------------------------------------------------ */

export type Bottle = {
  group: THREE.Group;
  /** The cap, so the home page can unscrew and lift it. */
  cap: THREE.Group;
  /** Height of the opening, in the bottle's own space. */
  mouthY: number;
  height: number;
};

/**
 * A child-resistant pill bottle ~2.6 units tall: glossy white body,
 * wrapped label, ridged cap. `capColor` defaults to navy.
 */
export function makeBottle(
  label: LabelSpec,
  opts: { color?: string; capColor?: string; scale?: number } = {},
): Bottle {
  const color = opts.color ?? "#f4f8fb";
  const capColor = opts.capColor ?? PALETTE.navy;
  const group = new THREE.Group();

  const profile: [number, number][] = [
    [0, 0],
    [0.62, 0],
    ...arc(0.62, 0.14, 0.14, -Math.PI / 2, 0, 7), // base radius
    [0.76, 1.85],
    ...arc(0.76 - 0.3, 1.85, 0.3, 0, Math.PI / 2 - 0.45, 10), // shoulder
    [0.52, 2.27],
    [0.5, 2.3],
    [0.5, 2.38],
    [0.54, 2.4],
    [0.54, 2.44],
    [0.46, 2.44],
    [0.46, 2.34],
    [0, 2.3],
  ];
  const body = new THREE.Mesh(lathe(profile), plastic(color, 0.3));
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // wrapped label (open cylinder) — a little glossy, like paper under varnish
  const arcLength = Math.PI * 1.72;
  const radius = 0.775;
  const height = 1.34;
  const circumference = radius * arcLength;
  const tex = labelTexture(label, circumference / height, 0.4);
  const labelMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(
      radius,
      radius,
      height,
      128,
      1,
      true,
      -arcLength / 2,
      arcLength,
    ),
    new THREE.MeshPhysicalMaterial({
      map: tex,
      roughness: 0.42,
      clearcoat: 0.5,
      clearcoatRoughness: 0.3,
      side: THREE.DoubleSide,
    }),
  );
  labelMesh.position.y = 0.95;
  // CylinderGeometry has u=0.5 at theta=0 (+z): the label faces the camera
  labelMesh.receiveShadow = true;
  group.add(labelMesh);

  // cap with ridges
  const cap = new THREE.Group();
  const bump = ribbedBump(60);
  const capBody = new THREE.Mesh(
    lathe([
      [0, 0],
      [0.6, 0],
      [0.62, 0.03],
      [0.62, 0.5],
      ...arc(0.56, 0.5, 0.06, 0, Math.PI / 2, 5),
      [0, 0.56],
    ]),
    new THREE.MeshPhysicalMaterial({
      color: capColor,
      roughness: 0.34,
      clearcoat: 0.7,
      clearcoatRoughness: 0.2,
      bumpMap: bump,
      bumpScale: 1.2,
    }),
  );
  capBody.castShadow = true;
  cap.add(capBody);
  // arrow mark on top, like a real child-safe cap
  const mark = new THREE.Mesh(
    new THREE.RingGeometry(0.22, 0.27, 48, 1, 0, Math.PI * 1.5),
    new THREE.MeshBasicMaterial({
      color: PALETTE.baby,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    }),
  );
  mark.rotation.x = -Math.PI / 2;
  mark.position.y = 0.562;
  cap.add(mark);
  cap.position.y = 2.44;
  group.add(cap);

  // dark inside the mouth for when the cap is off
  const inside = new THREE.Mesh(
    new THREE.CircleGeometry(0.46, 48),
    new THREE.MeshBasicMaterial({ color: "#10202e" }),
  );
  inside.rotation.x = -Math.PI / 2;
  inside.position.y = 2.33;
  group.add(inside);

  if (opts.scale) group.scale.setScalar(opts.scale);
  return { group, cap, mouthY: 2.44, height: 3.0 };
}

export type HeroBottle = Bottle & {
  /** Pills seen through the plastic; the home page hides them as the bottle empties. */
  fill: THREE.InstancedMesh;
};

/**
 * The home-page bottle: translucent cobalt plastic with real thickness,
 * threaded neck, pills visible inside, a paper label and a white ribbed cap.
 */
export function makeHeroBottle(label: LabelSpec, opts: { scale?: number } = {}): HeroBottle {
  const group = new THREE.Group();
  const outer: [number, number][] = [
    [0, 0],
    [0.6, 0],
    ...arc(0.6, 0.16, 0.16, -Math.PI / 2, 0, 8),
    [0.76, 1.85],
    ...arc(0.76 - 0.3, 1.85, 0.3, 0, Math.PI / 2 - 0.45, 12),
    [0.5, 2.27],
    [0.48, 2.3],
    [0.5, 2.34],
    [0.48, 2.37],
    [0.5, 2.4],
    [0.52, 2.43],
    [0.5, 2.46],
  ];
  // the inner wall gives the plastic visible thickness
  const inner: [number, number][] = outer.map(([r, y]) => [Math.max(0, r - 0.045), y]);
  const glass = new THREE.MeshPhysicalMaterial({
    color: "#2f86c4",
    transmission: 0.92,
    thickness: 0.55,
    ior: 1.5,
    roughness: 0.07,
    attenuationColor: new THREE.Color("#0f4a7c"),
    attenuationDistance: 0.9,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.4,
    specularIntensity: 1,
  });
  const shell = new THREE.Mesh(lathe(outer), glass);
  shell.castShadow = true;
  group.add(shell);
  const liner = new THREE.Mesh(
    lathe(inner.slice().reverse()),
    new THREE.MeshPhysicalMaterial({
      color: "#1a5f9a",
      transparent: true,
      opacity: 0.35,
      roughness: 0.2,
      side: THREE.BackSide,
      depthWrite: false,
    }),
  );
  group.add(liner);

  // pills piled inside, seen through the plastic
  const fillCount = 70;
  const fill = new THREE.InstancedMesh(
    new THREE.CapsuleGeometry(0.075, 0.19, 6, 12),
    new THREE.MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.3, clearcoat: 0.8 }),
    fillCount,
  );
  const tmp = new THREE.Object3D();
  const col = new THREE.Color();
  const palette = [PALETTE.white, "#f2a93b", "#f07f6c", PALETTE.baby, "#f7fafc"];
  let seed = 11;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < fillCount; i++) {
    const a = r() * Math.PI * 2;
    const rad = Math.sqrt(r()) * 0.58;
    tmp.position.set(Math.cos(a) * rad, 0.2 + r() * 1.5, Math.sin(a) * rad);
    tmp.rotation.set(r() * 3, r() * 3, r() * 3);
    tmp.scale.setScalar(1.25);
    tmp.updateMatrix();
    fill.setMatrixAt(i, tmp.matrix);
    col.set(palette[i % palette.length]);
    fill.setColorAt(i, col);
  }
  group.add(fill);

  // paper label
  const arcLength = Math.PI * 1.6;
  const radius = 0.785;
  const height = 1.2;
  const labelMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, height, 128, 1, true, -arcLength / 2, arcLength),
    new THREE.MeshPhysicalMaterial({
      map: labelTexture(label, (radius * arcLength) / height, 0.4),
      roughness: 0.5,
      clearcoat: 0.35,
      side: THREE.FrontSide,
    }),
  );
  labelMesh.position.y = 0.95;
  group.add(labelMesh);

  // white ribbed child-safe cap
  const cap = new THREE.Group();
  const capBody = new THREE.Mesh(
    lathe([
      [0, 0],
      [0.62, 0],
      [0.64, 0.03],
      [0.64, 0.52],
      ...arc(0.58, 0.52, 0.06, 0, Math.PI / 2, 5),
      [0, 0.58],
    ]),
    new THREE.MeshPhysicalMaterial({
      color: "#f4f8fb",
      roughness: 0.38,
      clearcoat: 0.5,
      clearcoatRoughness: 0.25,
      bumpMap: ribbedBump(64),
      bumpScale: 1.4,
    }),
  );
  capBody.castShadow = true;
  cap.add(capBody);
  const seal = new THREE.Mesh(
    new THREE.RingGeometry(0.2, 0.25, 48, 1, 0, Math.PI * 1.5),
    new THREE.MeshBasicMaterial({ color: PALETTE.action ?? "#1f6fa8", side: THREE.DoubleSide }),
  );
  seal.rotation.x = -Math.PI / 2;
  seal.position.y = 0.582;
  cap.add(seal);
  cap.position.y = 2.44;
  group.add(cap);

  if (opts.scale) group.scale.setScalar(opts.scale);
  return { group, cap, mouthY: 2.46, height: 3.0, fill };
}

/** Tall syrup bottle with a dosing cup on top. */
export function makeSyrup(label: LabelSpec): THREE.Group {
  const group = new THREE.Group();
  const profile: [number, number][] = [
    [0, 0],
    [0.58, 0],
    ...arc(0.58, 0.12, 0.12, -Math.PI / 2, 0, 6),
    [0.7, 2.2],
    ...arc(0.7 - 0.34, 2.2, 0.34, 0, Math.PI / 2, 10),
    [0.34, 2.54],
    [0.3, 2.9],
    [0.34, 2.96],
    [0.3, 3.0],
    [0, 3.0],
  ];
  const body = new THREE.Mesh(lathe(profile), plastic("#f4f8fb", 0.28));
  group.add(body);
  const arcLength = Math.PI * 1.7;
  const radius = 0.715;
  const height = 1.5;
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(
      radius,
      radius,
      height,
      128,
      1,
      true,
      -arcLength / 2,
      arcLength,
    ),
    new THREE.MeshPhysicalMaterial({
      map: labelTexture(label, (radius * arcLength) / height, 0.36),
      roughness: 0.42,
      clearcoat: 0.5,
      side: THREE.DoubleSide,
    }),
  );
  mesh.position.y = 1.05;
  group.add(mesh);
  const cup = new THREE.Mesh(
    lathe([
      [0, 0],
      [0.42, 0],
      [0.5, 0.05],
      [0.5, 0.55],
      [0.46, 0.55],
      [0.46, 0.08],
      [0, 0.04],
    ]),
    new THREE.MeshPhysicalMaterial({
      color: "#d6ecfa",
      roughness: 0.15,
      transmission: 0.6,
      thickness: 0.3,
      transparent: true,
      opacity: 0.92,
      clearcoat: 1,
    }),
  );
  cup.position.y = 2.98;
  cup.scale.setScalar(1.05);
  group.add(cup);
  return group;
}

/** Small amber glass bottle with a dropper (clove oil, spirits of peppermint). */
export function makeDropper(label: LabelSpec): THREE.Group {
  const group = new THREE.Group();
  const glass = new THREE.MeshPhysicalMaterial({
    color: "#8a4a14",
    roughness: 0.08,
    metalness: 0,
    transmission: 0.25,
    thickness: 0.6,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    ior: 1.5,
  });
  const body = new THREE.Mesh(
    lathe([
      [0, 0],
      [0.5, 0],
      ...arc(0.5, 0.1, 0.1, -Math.PI / 2, 0, 5),
      [0.6, 1.2],
      ...arc(0.6 - 0.32, 1.2, 0.32, 0, Math.PI / 2, 8),
      [0.28, 1.52],
      [0.24, 1.66],
      [0.28, 1.7],
      [0.2, 1.7],
      [0, 1.6],
    ]),
    glass,
  );
  group.add(body);
  const arcLength = Math.PI * 1.55;
  const radius = 0.615;
  const height = 0.95;
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(
      radius,
      radius,
      height,
      96,
      1,
      true,
      -arcLength / 2,
      arcLength,
    ),
    new THREE.MeshPhysicalMaterial({
      map: labelTexture(label, (radius * arcLength) / height, 0.36),
      roughness: 0.45,
      side: THREE.DoubleSide,
    }),
  );
  mesh.position.y = 0.62;
  group.add(mesh);
  const collar = new THREE.Mesh(
    lathe([
      [0, 0],
      [0.31, 0],
      [0.31, 0.34],
      [0.27, 0.38],
      [0, 0.38],
    ]),
    plastic(PALETTE.navy, 0.35),
  );
  collar.position.y = 1.66;
  group.add(collar);
  const bulb = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.19, 0.5, 8, 24),
    plastic("#0b1824", 0.5),
  );
  bulb.position.y = 2.28;
  group.add(bulb);
  return group;
}

/** White spray bottle with a blue pump (nasal spray). */
export function makeSpray(label: LabelSpec): THREE.Group {
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    lathe([
      [0, 0],
      [0.46, 0],
      ...arc(0.46, 0.1, 0.1, -Math.PI / 2, 0, 5),
      [0.56, 1.3],
      ...arc(0.56 - 0.3, 1.3, 0.3, 0, Math.PI / 2, 8),
      [0.26, 1.6],
      [0.24, 1.75],
      [0, 1.75],
    ]),
    plastic("#f4f8fb", 0.3),
  );
  group.add(body);
  const arcLength = Math.PI * 1.6;
  const radius = 0.565;
  const height = 1.0;
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(
      radius,
      radius,
      height,
      96,
      1,
      true,
      -arcLength / 2,
      arcLength,
    ),
    new THREE.MeshPhysicalMaterial({
      map: labelTexture(label, (radius * arcLength) / height, 0.36),
      roughness: 0.42,
      clearcoat: 0.4,
      side: THREE.DoubleSide,
    }),
  );
  mesh.position.y = 0.72;
  group.add(mesh);
  const collar = new THREE.Mesh(
    lathe([
      [0, 0],
      [0.3, 0],
      [0.3, 0.3],
      [0.22, 0.36],
      [0, 0.36],
    ]),
    plastic(PALETTE.action, 0.3),
  );
  collar.position.y = 1.74;
  group.add(collar);
  const nozzle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.2, 0.42, 32),
    plastic("#ffffff", 0.3),
  );
  nozzle.position.y = 2.28;
  group.add(nozzle);
  const tip = new THREE.Mesh(
    new THREE.CylinderGeometry(0.07, 0.14, 0.2, 32),
    plastic(PALETTE.baby, 0.3),
  );
  tip.position.y = 2.6;
  group.add(tip);
  return group;
}

/** Squeeze tube standing on its cap (moisturizer, sunscreen, lip balm). */
export function makeTube(
  label: LabelSpec,
  opts: { radius?: number; length?: number } = {},
): THREE.Group {
  const group = new THREE.Group();
  const r = opts.radius ?? 0.62;
  const len = opts.length ?? 2.6;
  const white = plastic("#f7fafc", 0.3);
  const capH = 0.46;
  const cap = new THREE.Mesh(
    lathe([
      [0, 0],
      [r * 0.62, 0],
      [r * 0.62, capH - 0.05],
      [r * 0.55, capH],
      [0, capH],
    ]),
    new THREE.MeshPhysicalMaterial({
      color: PALETTE.navy,
      roughness: 0.32,
      clearcoat: 0.7,
      bumpMap: ribbedBump(40),
      bumpScale: 0.8,
    }),
  );
  group.add(cap);
  const shoulderH = 0.34;
  const shoulder = new THREE.Mesh(
    new THREE.CylinderGeometry(r, r * 0.62, shoulderH, 64, 1, true),
    white,
  );
  shoulder.position.y = capH + shoulderH / 2;
  group.add(shoulder);
  const arcLength = Math.PI * 2;
  const bodyH = len;
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(
      r,
      r,
      bodyH,
      128,
      1,
      true,
      -arcLength / 2,
      arcLength,
    ),
    new THREE.MeshPhysicalMaterial({
      map: labelTexture(label, (r * arcLength) / bodyH, 0.3),
      roughness: 0.34,
      clearcoat: 0.6,
      clearcoatRoughness: 0.2,
      side: THREE.DoubleSide,
    }),
  );
  body.position.y = capH + shoulderH + bodyH / 2;
  group.add(body);
  // flattened, crimped top
  const crimpBase = capH + shoulderH + bodyH;
  const crimp = new THREE.Mesh(
    new THREE.CylinderGeometry(r, r, 0.3, 64),
    white,
  );
  crimp.scale.set(1, 1, 0.16);
  crimp.position.y = crimpBase + 0.15;
  group.add(crimp);
  const seal = new THREE.Mesh(
    new THREE.BoxGeometry(r * 2, 0.07, 0.07),
    plastic(PALETTE.baby, 0.5),
  );
  seal.position.y = crimpBase + 0.22;
  group.add(seal);
  return group;
}

/** Short wide jar with a lid (candle, lozenges, moisturizer). */
export function makeJar(
  label: LabelSpec,
  opts: { radius?: number; height?: number; lid?: string } = {},
): THREE.Group {
  const group = new THREE.Group();
  const r = opts.radius ?? 1.05;
  const h = opts.height ?? 1.5;
  const body = new THREE.Mesh(
    lathe([
      [0, 0],
      [r - 0.08, 0],
      ...arc(r - 0.08, 0.08, 0.08, -Math.PI / 2, 0, 4),
      [r, h],
      [r - 0.04, h + 0.02],
      [0, h + 0.02],
    ]),
    plastic("#f4f8fb", 0.26),
  );
  group.add(body);
  const arcLength = Math.PI * 1.75;
  const lh = h * 0.78;
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(
      r + 0.012,
      r + 0.012,
      lh,
      128,
      1,
      true,
      -arcLength / 2,
      arcLength,
    ),
    new THREE.MeshPhysicalMaterial({
      map: labelTexture(label, ((r + 0.012) * arcLength) / lh, 0.34),
      roughness: 0.42,
      clearcoat: 0.5,
      side: THREE.DoubleSide,
    }),
  );
  mesh.position.y = h * 0.48;
  group.add(mesh);
  const lid = new THREE.Mesh(
    lathe([
      [0, 0],
      [r + 0.03, 0],
      [r + 0.05, 0.04],
      [r + 0.05, 0.36],
      ...arc(r - 0.01, 0.36, 0.06, 0, Math.PI / 2, 5),
      [0, 0.42],
    ]),
    new THREE.MeshPhysicalMaterial({
      color: opts.lid ?? PALETTE.navy,
      roughness: 0.3,
      clearcoat: 0.7,
      bumpMap: ribbedBump(72),
      bumpScale: 0.8,
    }),
  );
  lid.position.y = h;
  group.add(lid);
  return group;
}

/** A retail carton. `width`/`height`/`depth` in units; the label is the front face. */
export function makeBox(
  label: LabelSpec,
  opts: { width?: number; height?: number; depth?: number } = {},
): THREE.Group {
  const group = new THREE.Group();
  const w = opts.width ?? 1.7;
  const h = opts.height ?? 2.4;
  const d = opts.depth ?? 0.85;
  const front = new THREE.MeshPhysicalMaterial({
    map: labelTexture(label, w / h, 0.84),
    roughness: 0.4,
    clearcoat: 0.45,
    clearcoatRoughness: 0.25,
  });
  const accent = ACCENTS[label.accent ?? "blue"];
  const sideTex = (() => {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 760;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#f4f9fd";
    ctx.fillRect(0, 0, 256, 760);
    ctx.fillStyle = PALETTE.navy;
    ctx.fillRect(0, 0, 256, 150);
    ctx.fillStyle = accent;
    ctx.fillRect(0, 760 - 106, 256, 106);
    ctx.save();
    ctx.translate(128, 380);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = PALETTE.ink;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `700 50px ${SANS}`;
    const t =
      label.title.length > 26 ? label.title.slice(0, 24) + "…" : label.title;
    ctx.fillText(t, 0, 0);
    ctx.restore();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
  })();
  const side = new THREE.MeshPhysicalMaterial({
    map: sideTex,
    roughness: 0.45,
    clearcoat: 0.35,
  });
  const topMat = new THREE.MeshPhysicalMaterial({
    color: "#f4f9fd",
    roughness: 0.45,
    clearcoat: 0.35,
  });
  // order: +x, -x, +y, -y, +z (front), -z
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [
    side,
    side,
    topMat,
    topMat,
    front,
    front,
  ]);
  mesh.position.y = h / 2;
  mesh.castShadow = true;
  group.add(mesh);
  // faint rounded edge highlights read as a printed carton, not a CG cube
  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(
      new THREE.BoxGeometry(w + 0.004, h + 0.004, d + 0.004),
    ),
    new THREE.LineBasicMaterial({
      color: "#ffffff",
      transparent: true,
      opacity: 0.55,
    }),
  );
  edges.position.y = h / 2;
  group.add(edges);
  return group;
}

/* ------------------------------------------------------------------ */
/* Pills                                                                */
/* ------------------------------------------------------------------ */

export type PillKind = "capsule" | "tablet" | "softgel" | "gummy";
export const PILL_COLORS = {
  baby: "#a9d8f5",
  blue: "#1f6fa8",
  white: "#f7fafc",
  navy: "#2a4a68",
  amber: "#f2a93b",
  coral: "#f07f6c",
} as const;

export function pillGeometry(kind: PillKind): THREE.BufferGeometry {
  switch (kind) {
    case "capsule":
      return new THREE.CapsuleGeometry(0.075, 0.19, 8, 16);
    case "softgel": {
      const g = new THREE.CapsuleGeometry(0.085, 0.14, 8, 16);
      return g;
    }
    case "gummy":
      return new THREE.SphereGeometry(0.1, 18, 14);
    default: {
      // round tablet with a soft edge
      const pts: THREE.Vector2[] = [new THREE.Vector2(0, -0.045)];
      for (let i = 0; i <= 6; i++) {
        const a = -Math.PI / 2 + (Math.PI * i) / 12;
        pts.push(
          new THREE.Vector2(
            0.1 - 0.04 + Math.cos(a) * 0.04,
            Math.sin(a) * 0.045,
          ),
        );
      }
      pts.push(new THREE.Vector2(0.1, 0.045));
      for (let i = 0; i <= 6; i++) {
        const a = (Math.PI * i) / 12;
        pts.push(
          new THREE.Vector2(
            0.06 + Math.cos(a) * 0.04,
            0.045 + Math.sin(a) * 0.012,
          ),
        );
      }
      pts.push(new THREE.Vector2(0, 0.057));
      return new THREE.LatheGeometry(pts, 32);
    }
  }
}

export function pillMaterial(kind: PillKind, color: string) {
  if (kind === "softgel")
    return new THREE.MeshPhysicalMaterial({
      color,
      roughness: 0.12,
      transmission: 0.55,
      thickness: 0.3,
      clearcoat: 1,
      clearcoatRoughness: 0.05,
      ior: 1.45,
    });
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: kind === "gummy" ? 0.35 : 0.28,
    clearcoat: 0.9,
    clearcoatRoughness: 0.18,
  });
}

/** A few pills lying next to a product, for the studio shots. */
export function scatterPills(
  count: number,
  color: string,
  kind: PillKind = "tablet",
  seed = 3,
): THREE.Group {
  const g = new THREE.Group();
  let s = seed;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  const geo = pillGeometry(kind);
  const mat = pillMaterial(kind, color);
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(
      0.95 + rnd() * 0.75 + i * 0.12,
      0.06,
      0.55 + rnd() * 0.45 - i * 0.1,
    );
    m.rotation.set(rnd() < 0.5 ? 0 : Math.PI / 2, rnd() * 3, rnd() * 0.3);
    if (kind === "capsule" || kind === "softgel")
      m.rotation.set(Math.PI / 2, 0, rnd() * 3);
    m.scale.setScalar(1.35);
    m.castShadow = true;
    g.add(m);
  }
  return g;
}

/* ------------------------------------------------------------------ */
/* Studio lighting                                                      */
/* ------------------------------------------------------------------ */

/** Soft studio reflections so gloss and clearcoat have something to reflect. */
export function studioEnvironment(
  renderer: THREE.WebGLRenderer,
): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  return env;
}

/** A blurred contact shadow under a product (cheap and soft). */
export function contactShadow(radius = 1.6, opacity = 0.35): THREE.Mesh {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, `rgba(14,34,53,${opacity})`);
  g.addColorStop(0.5, `rgba(14,34,53,${opacity * 0.45})`);
  g.addColorStop(1, "rgba(14,34,53,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(radius * 2, radius * 2),
    new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
    }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.005;
  return mesh;
}

export function disposeObject(root: THREE.Object3D) {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
    for (const m of Array.isArray(mat) ? mat : mat ? [mat] : []) {
      for (const key of Object.keys(m)) {
        const v = (m as unknown as Record<string, unknown>)[key];
        if (v instanceof THREE.Texture) v.dispose();
      }
      m.dispose();
    }
  });
}
