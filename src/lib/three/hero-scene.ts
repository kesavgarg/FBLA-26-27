/**
 * Home-page hero: a pill bottle opens as you scroll and colorful pills swirl
 * out of it. Everything is a pure function of the scroll progress `p` (0 → 1),
 * so it scrubs smoothly in both directions:
 *
 *   0.00–0.18  the bottle turns toward you, label forward
 *   0.14–0.36  it tips toward the camera, the cap unscrews and lifts away
 *   0.30–0.66  pills pour out of the mouth in a rising spiral (staggered)
 *   0.36–0.58  the scene slides to the right to make room for text
 *   0.66–1.00  the swirl widens and settles into a slow orbit
 *
 * Browser only. The React side (components/home/pill-hero.tsx) owns scrolling
 * and text; this file owns the 3D.
 */
import * as THREE from "three";
import {
  PALETTE,
  PILL_COLORS,
  disposeObject,
  makeBottle,
  pillGeometry,
  studioEnvironment,
  type LabelSpec,
  type PillKind,
} from "./models";

export type HeroScene = {
  setProgress(p: number): void;
  /** Reduced motion: draw one calm frame and stop animating. */
  setStill(still: boolean): void;
  setVisible(visible: boolean): void;
  resize(): void;
  dispose(): void;
};

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeOut = (t: number) => 1 - Math.pow(1 - clamp(t), 3);

/** Small seeded generator so every visit swirls the same way. */
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

type PillSet = {
  mesh: THREE.InstancedMesh;
  start: Float32Array;
  dur: Float32Array;
  angle: Float32Array;
  turns: Float32Array;
  reach: Float32Array;
  rise: Float32Array;
  orbit: Float32Array;
  spin: Float32Array;
  phase: Float32Array;
  scale: Float32Array;
};

const COLOR_WEIGHTS: [keyof typeof PILL_COLORS, number][] = [
  ["blue", 0.2],
  ["baby", 0.22],
  ["white", 0.18],
  ["amber", 0.16],
  ["coral", 0.12],
  ["navy", 0.12],
];

export function createHeroScene(canvas: HTMLCanvasElement, label: LabelSpec): HeroScene {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  const scene = new THREE.Scene();
  scene.environment = studioEnvironment(renderer);
  scene.environmentIntensity = 0.75;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 80);

  // lights: a cool key from the left, a soft rim from behind, and a glow at the mouth
  const key = new THREE.DirectionalLight("#dff1ff", 2.6);
  key.position.set(-5, 6, 6);
  scene.add(key);
  const rim = new THREE.DirectionalLight("#7cc4f2", 2.2);
  rim.position.set(6, 3, -5);
  scene.add(rim);
  const fill = new THREE.DirectionalLight("#ffffff", 0.5);
  fill.position.set(4, -2, 5);
  scene.add(fill);
  const mouthLight = new THREE.PointLight("#bfe3ff", 0, 9, 1.6);
  scene.add(mouthLight);

  const rig = new THREE.Group();
  scene.add(rig);

  // the bottle
  const bottle = makeBottle(label, { scale: 1.25 });
  rig.add(bottle.group);

  // a soft pool of light under the bottle
  const poolCanvas = document.createElement("canvas");
  poolCanvas.width = poolCanvas.height = 256;
  const pctx = poolCanvas.getContext("2d")!;
  const pg = pctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  pg.addColorStop(0, "rgba(169,216,245,0.55)");
  pg.addColorStop(0.45, "rgba(60,130,190,0.22)");
  pg.addColorStop(1, "rgba(31,111,168,0)");
  pctx.fillStyle = pg;
  pctx.fillRect(0, 0, 256, 256);
  const poolTex = new THREE.CanvasTexture(poolCanvas);
  const pool = new THREE.Mesh(
    new THREE.PlaneGeometry(7, 7),
    new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = -0.04;
  rig.add(pool);

  // pills: three instanced meshes (capsules, tablets, softgels), tinted per instance
  const rand = rng(7);
  const pickColor = () => {
    let r = rand();
    for (const [key2, w] of COLOR_WEIGHTS) {
      if ((r -= w) <= 0) return key2;
    }
    return "baby" as const;
  };
  const makeSet = (kind: PillKind, count: number, sizeBase: number): PillSet => {
    const mat = new THREE.MeshPhysicalMaterial({
      color: "#ffffff",
      roughness: kind === "softgel" ? 0.14 : 0.28,
      clearcoat: 1,
      clearcoatRoughness: kind === "softgel" ? 0.04 : 0.14,
      sheen: 0.3,
    });
    const mesh = new THREE.InstancedMesh(pillGeometry(kind), mat, count);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    const f = () => new Float32Array(count);
    const set: PillSet = { mesh, start: f(), dur: f(), angle: f(), turns: f(), reach: f(), rise: f(), orbit: f(), spin: f(), phase: f(), scale: f() };
    const color = new THREE.Color();
    for (let i = 0; i < count; i++) {
      set.start[i] = 0.3 + rand() * 0.28;
      set.dur[i] = 0.2 + rand() * 0.16;
      set.angle[i] = rand() * Math.PI * 2;
      set.turns[i] = Math.PI * 2 * (1.1 + rand() * 1.6);
      set.reach[i] = 1.1 + rand() * 2.9;
      set.rise[i] = 0.4 + rand() * 4.4;
      set.orbit[i] = (rand() < 0.5 ? 1 : -1) * (3 + rand() * 7);
      set.spin[i] = 4 + rand() * 12;
      set.phase[i] = rand() * Math.PI * 2;
      set.scale[i] = sizeBase * (0.9 + rand() * 0.5);
      color.set(PILL_COLORS[pickColor()]);
      mesh.setColorAt(i, color);
    }
    mesh.instanceColor!.needsUpdate = true;
    rig.add(mesh);
    return set;
  };
  const sets = [makeSet("capsule", 90, 1.55), makeSet("tablet", 100, 1.5), makeSet("softgel", 50, 1.5)];

  // fine dust that drifts through the light
  const dustCount = 160;
  const dustPos = new Float32Array(dustCount * 3);
  const dustSeed = new Float32Array(dustCount);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = (rand() - 0.5) * 14;
    dustPos[i * 3 + 1] = rand() * 8 - 1;
    dustPos[i * 3 + 2] = (rand() - 0.5) * 8;
    dustSeed[i] = rand() * 10;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos.slice(), 3));
  const dust = new THREE.Points(
    dustGeo,
    new THREE.PointsMaterial({ color: "#cfe9ff", size: 0.05, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }),
  );
  rig.add(dust);

  // ---- per-frame state -------------------------------------------------
  const dummy = new THREE.Object3D();
  const mouth = new THREE.Vector3();
  const mouthLocal = new THREE.Vector3(0, bottle.mouthY, 0);
  const lookAt = new THREE.Vector3();
  let target = 0;
  let current = 0;
  let still = false;
  let visible = true;
  let frame = 0;
  let last = performance.now();
  let aspect = 1;

  function layout(p: number, time: number) {
    const wide = aspect > 1.15;
    const shift = smooth(0.34, 0.56, p);
    rig.position.x = wide ? lerp(1.5, 3.3, shift) : 0;
    rig.position.y = 0;

    // camera orbits slowly and pulls back to take in the swirl
    const az = lerp(-0.2, 0.55, smooth(0, 1, p));
    const elev = lerp(2.2, 3.4, smooth(0.1, 0.7, p));
    const dist = lerp(10.2, 15.2, smooth(0.16, 0.7, p)) * (wide ? 1 : lerp(1.45, 1.7, smooth(0.2, 0.6, p)));
    camera.position.set(Math.sin(az) * dist + rig.position.x, elev, Math.cos(az) * dist);
    lookAt.set(rig.position.x, lerp(1.6, 3.4, smooth(0.2, 0.6, p)) - (wide ? 0 : 1.9), 0);
    camera.lookAt(lookAt);

    // bottle: turn, tip toward the camera, uncap
    const tip = smooth(0.14, 0.34, p);
    bottle.group.rotation.set(-0.34 * tip, -0.45 + p * 2.3, 0.05 * Math.sin(time * 0.7));
    bottle.group.position.y = 0.04 + Math.sin(time * 0.9) * 0.04 + 0.25 * tip;

    const lift = smooth(0.16, 0.34, p);
    const away = smooth(0.3, 0.52, p);
    bottle.cap.position.set(away * 2.2, bottle.mouthY + easeOut(lift) * 1.3 + away * 1.2, away * -1.4);
    bottle.cap.rotation.set(away * 1.1, lift * Math.PI * 6, away * 0.9);
    const capScale = 1 - smooth(0.5, 0.6, p);
    bottle.cap.scale.setScalar(Math.max(0.0001, capScale));
    bottle.cap.visible = capScale > 0.01;

    pool.scale.setScalar(lerp(1, 1.5, smooth(0.3, 0.7, p)));
    (pool.material as THREE.MeshBasicMaterial).opacity = lerp(0.9, 0.5, smooth(0.5, 1, p));
  }

  function updatePills(p: number, time: number) {
    bottle.group.updateMatrixWorld(true);
    mouth.copy(mouthLocal);
    bottle.group.localToWorld(mouth);
    rig.worldToLocal(mouth);

    const settle = smooth(0.68, 1, p);
    let emerging = 0;
    for (const set of sets) {
      const n = set.mesh.count;
      for (let i = 0; i < n; i++) {
        const s = clamp((p - set.start[i]) / set.dur[i]);
        if (s <= 0) {
          dummy.position.copy(mouth);
          dummy.scale.setScalar(0.0001);
          dummy.updateMatrix();
          set.mesh.setMatrixAt(i, dummy.matrix);
          continue;
        }
        emerging += s < 1 ? 1 : 0;
        const e = easeOut(s);
        const post = Math.max(0, p - (set.start[i] + set.dur[i]));
        const theta = set.angle[i] + e * set.turns[i] + post * set.orbit[i] + time * 0.1 * Math.sign(set.orbit[i]);
        const reach = set.reach[i] * (1 + 0.35 * settle);
        const r = 0.12 + (reach - 0.12) * Math.pow(e, 0.65);
        const rise = lerp(set.rise[i], set.rise[i] * 0.55 + 0.6, settle);
        const y = mouth.y + e * rise + Math.sin(time * 1.2 + set.phase[i]) * 0.07 * e;
        dummy.position.set(mouth.x + Math.cos(theta) * r, y, mouth.z + Math.sin(theta) * r * 0.75);
        dummy.rotation.set(set.spin[i] * 0.2 * p + set.phase[i], set.spin[i] * p * 0.7 + time * 0.3, set.phase[i] * 0.5 + e * 3);
        dummy.scale.setScalar(set.scale[i] * smooth(0, 0.12, s));
        dummy.updateMatrix();
        set.mesh.setMatrixAt(i, dummy.matrix);
      }
      set.mesh.instanceMatrix.needsUpdate = true;
    }
    mouthLight.position.set(mouth.x + rig.position.x, mouth.y + 0.6, mouth.z + 0.4);
    mouthLight.intensity = 26 * smooth(0.28, 0.4, p) * (1 - smooth(0.7, 0.95, p) * 0.7) * (emerging > 0 ? 1 : 0.5);
  }

  function updateDust(time: number, p: number) {
    const pos = dustGeo.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < dustCount; i++) {
      pos.setXYZ(
        i,
        dustPos[i * 3] + Math.sin(time * 0.15 + dustSeed[i]) * 0.5,
        ((dustPos[i * 3 + 1] + time * (0.05 + dustSeed[i] * 0.01) + 1) % 9) - 1,
        dustPos[i * 3 + 2] + Math.cos(time * 0.12 + dustSeed[i]) * 0.4,
      );
    }
    pos.needsUpdate = true;
    (dust.material as THREE.PointsMaterial).opacity = lerp(0.35, 0.7, smooth(0.25, 0.6, p));
  }

  function draw(time: number) {
    layout(current, time);
    updatePills(current, time);
    updateDust(time, current);
    renderer.render(scene, camera);
  }

  function tick(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    current += (target - current) * Math.min(1, dt * 7);
    if (Math.abs(target - current) < 0.0002) current = target;
    draw(now / 1000);
    if (!still && visible) frame = requestAnimationFrame(tick);
    else frame = 0;
  }

  function kick() {
    if (!frame) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, w < 700 ? 1.6 : 1.75));
    renderer.setSize(w, h, false);
    aspect = w / h;
    camera.aspect = aspect;
    camera.fov = aspect > 1.15 ? 30 : 36;
    camera.updateProjectionMatrix();
    kick();
  }
  resize();
  draw(0);

  return {
    setProgress(p) {
      target = clamp(p);
      if (still) current = target;
      kick();
    },
    setStill(v) {
      still = v;
      if (v) current = target;
      kick();
    },
    setVisible(v) {
      visible = v;
      kick();
    },
    resize,
    dispose() {
      cancelAnimationFrame(frame);
      frame = 0;
      for (const set of sets) set.mesh.dispose();
      disposeObject(scene);
      poolTex.dispose();
      renderer.dispose();
    },
  };
}

export { PALETTE };
