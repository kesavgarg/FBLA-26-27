// Render every product's studio picture (800x700 WebP) from the 3D models.
// Needs the dev server on :3000.
//   node presentation/tools/render-products.mjs [slugRegex]
import { chromium } from "@playwright/test";
import { execFileSync } from "node:child_process";
import fs from "node:fs";

const ONLY = process.argv[2] ? new RegExp(process.argv[2]) : null;
const OUT = "public/products/renders";
fs.mkdirSync(OUT, { recursive: true });
const src = fs.readFileSync("src/lib/product-renders.ts", "utf8");
const slugs = [...src.matchAll(/^  "([a-z0-9-]+)": \{/gm)].map((m) => m[1]).filter((s) => !ONLY || ONLY.test(s));

const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 900, height: 800 }, deviceScaleFactor: 2 });
for (const slug of slugs) {
  await page.goto(`http://localhost:3000/studio/${slug}`);
  await page.waitForSelector("canvas[data-ready=true]", { timeout: 30000 });
  await page.addStyleTag({ content: "nextjs-portal,header,nav,footer,[data-nextjs-toast]{display:none!important}" });
  await page.waitForTimeout(500);
  const png = `${OUT}/${slug}.png`;
  await page.locator("#frame").screenshot({ path: png });
  execFileSync("cwebp", ["-q", "88", "-resize", "1600", "1400", png, "-o", `${OUT}/${slug}.webp`, "-quiet"]);
  fs.rmSync(png);
  console.log(slug);
}
await browser.close();
