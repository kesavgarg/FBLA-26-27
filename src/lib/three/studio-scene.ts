/**
 * Product studio: one package on a soft floor, lit like a catalog photo.
 * Used by /studio/[slug], which presentation/tools/render-products.mjs
 * screenshots to make every product picture.
 */
import * as THREE from "three";
import { PRODUCT_RENDERS, type RenderSpec } from "@/lib/product-renders";
import {
  PILL_COLORS,
  contactShadow,
  disposeObject,
  makeBottle,
  makeBox,
  makeDropper,
  makeJar,
  makeSpray,
  makeSyrup,
  makeTube,
  scatterPills,
  studioEnvironment,
} from "./models";

function buildPackage(spec: RenderSpec): THREE.Object3D {
  const { kind, label, size } = spec;
  switch (kind) {
    case "bottle":
      return makeBottle(label).group;
    case "syrup":
      return makeSyrup(label);
    case "dropper":
      return makeDropper(label);
    case "spray":
      return makeSpray(label);
    case "tube":
      return makeTube(
        label,
        size ? { radius: size[0], length: size[1] * 2 } : {},
      );
    case "jar":
      return makeJar(label, size ? { radius: size[0], height: size[1] } : {});
    default:
      return makeBox(
        label,
        size ? { width: size[0], height: size[1], depth: size[2] } : {},
      );
  }
}

export function createStudio(canvas: HTMLCanvasElement, slug: string) {
  const spec = PRODUCT_RENDERS[slug];
  if (!spec) throw new Error(`No render spec for ${slug}`);
  const width = canvas.clientWidth || 800;
  const height = canvas.clientHeight || 700;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width, height, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.environment = studioEnvironment(renderer);
  scene.environmentIntensity = 0.85;

  const product = new THREE.Group();
  const pack = buildPackage(spec);
  product.add(pack);
  if (spec.pills) {
    const pills = scatterPills(
      spec.pills.count,
      PILL_COLORS[spec.pills.color],
      spec.pills.kind,
    );
    product.add(pills);
  }
  // a gentle three-quarter turn, so boxes show their side and bottles keep the label forward
  product.rotation.y =
    spec.kind === "box" ? -0.42 : spec.kind === "bottle" ? -0.12 : -0.2;
  scene.add(product);

  const box = new THREE.Box3().setFromObject(product);
  const center = box.getCenter(new THREE.Vector3());
  const sizeVec = box.getSize(new THREE.Vector3());

  const shadow = contactShadow(
    Math.max(sizeVec.x, sizeVec.z) * 0.95 + 0.6,
    0.4,
  );
  shadow.position.x = center.x;
  shadow.position.z = center.z;
  scene.add(shadow);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(20, 20),
    new THREE.ShadowMaterial({ opacity: 0.16 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const key = new THREE.DirectionalLight("#ffffff", 2.2);
  key.position.set(-4, 7, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 6;
  key.shadow.camera.left = -4;
  key.shadow.camera.right = 4;
  key.shadow.camera.top = 6;
  key.shadow.camera.bottom = -2;
  key.shadow.bias = -0.0004;
  scene.add(key);
  const rim = new THREE.DirectionalLight("#cfe9ff", 1.1);
  rim.position.set(5, 3, -4);
  scene.add(rim);

  const fov = 22;
  const camera = new THREE.PerspectiveCamera(fov, width / height, 0.1, 100);
  const radius = Math.max(
    sizeVec.y * 0.5 * 1.45,
    (Math.max(sizeVec.x, sizeVec.z) * 0.5 * 1.45) / (width / height),
  );
  const distance = radius / Math.tan(THREE.MathUtils.degToRad(fov / 2));
  camera.position.set(
    center.x,
    center.y + sizeVec.y * 0.16,
    center.z + distance,
  );
  camera.lookAt(center.x, center.y - sizeVec.y * 0.02, center.z);

  renderer.render(scene, camera);
  // fonts for the labels are loaded before this runs; draw once more after they settle
  document.fonts.ready.then(() => renderer.render(scene, camera));

  return {
    dispose() {
      disposeObject(scene);
      renderer.dispose();
    },
  };
}
