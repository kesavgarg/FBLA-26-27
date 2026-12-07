import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const w = Number(process.argv[2] || 1280), h = Number(process.argv[3] || 800);
const p = await b.newPage({ viewport: { width: w, height: h } });
const errs = [];
p.on("console", (m) => m.type() === "error" && errs.push(m.text()));
p.on("pageerror", (e) => errs.push(String(e)));
await p.goto("http://localhost:3000/", { waitUntil: "networkidle" });
await p.waitForTimeout(1500);
const total = await p.evaluate(() => document.querySelector("section > div").getBoundingClientRect().height - innerHeight);
for (const f of [0, 0.22, 0.4, 0.55, 0.75, 1]) {
  await p.evaluate((y) => scrollTo(0, y), f * total);
  await p.waitForTimeout(1800);
  await p.screenshot({ path: `/tmp/hero-${w}-${Math.round(f * 100)}.png` });
}
console.log(errs.join("\n") || "no errors");
await b.close();
