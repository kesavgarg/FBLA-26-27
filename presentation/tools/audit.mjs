// Accessibility (axe-core) + sideways-scroll audit of every page, every role.
// Usage: node --env-file=.env.local presentation/tools/audit.mjs
import { chromium } from "@playwright/test";
import path from "node:path";
const B = "http://localhost:3000";
const AXE = path.resolve("node_modules/axe-core/axe.min.js");
const PUBLIC = ["/", "/shop", "/shop/select-vitamin-d3", "/about", "/help", "/privacy", "/login", "/register", "/recover"];
// The doctor login can be changed in .env.local, like in the browser tests.
const DOCTOR = process.env.DEMO_DOCTOR_EMAIL?.trim().toLowerCase() ?? "doctor@goodson-demo.example";
const passwordFor = (email) => (email === DOCTOR && process.env.DEMO_DOCTOR_PASSWORD) || process.env.DEMO_USER_PASSWORD;
const ROLES = {
  "margaret@goodson-demo.example": ["/account", "/account/orders", "/account/prescriptions", "/account/health", "/account/health/check", "/account/consults", "/account/security", "/cart", "/checkout"],
  "pharmacist@goodson-demo.example": ["/staff", "/staff/refills", "/staff/inventory"],
  [DOCTOR]: ["/doctor"],
  "owner@goodson-demo.example": ["/owner", "/owner/reports", "/owner/restock", "/owner/audit", "/owner/users", "/owner/settings", "/owner/usability", "/owner/demo"],
};
const browser = await chromium.launch();
const axeHits = {};
const overflow = [];
let pages = 0;
async function run(width, display, doAxe) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 } });
  if (display) await ctx.addCookies([{ name: "gd_display", value: display, url: B }]);
  const page = await ctx.newPage();
  const visit = async (p) => {
    await page.goto(B + p);
    await page.waitForLoadState("networkidle");
    const sw = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (sw > 0) overflow.push(`${width}${display ? "/" + display : ""} ${p} +${sw}px`);
    if (doAxe) {
      pages++;
      await page.addScriptTag({ path: AXE });
      const v = await page.evaluate(async () => (await axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"] })).violations.map((x) => `${x.id}: ${x.nodes[0]?.target.join(" ")}`));
      for (const x of v) (axeHits[x] ??= []).push(p);
    }
  };
  for (const p of PUBLIC) await visit(p);
  for (const [email, paths] of Object.entries(ROLES)) {
    await ctx.clearCookies();
    if (display) await ctx.addCookies([{ name: "gd_display", value: display, url: B }]);
    await page.goto(B + "/login");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(passwordFor(email));
    await page.getByRole("button", { name: "Sign in with password" }).click();
    await page.waitForURL((u) => !u.pathname.startsWith("/login"));
    for (const p of paths) await visit(p);
  }
  await ctx.close();
}
// Each run has its own browser session and only reads pages, so they can overlap.
await Promise.all([run(1280, null, true), run(1280, "l1c1m0k1", true), run(390, null, false), run(320, null, false)]);
await run(390, "l1c0m0k0", false);
await browser.close();
console.log(`axe: ${pages} page checks, ${Object.keys(axeHits).length} rule(s) violated`);
for (const [k, v] of Object.entries(axeHits)) console.log(`  ${k}  (${v.length}×, e.g. ${v[0]})`);
console.log(`sideways scroll: ${overflow.length ? overflow.join("; ") : "none at 1280, 390, 320 and 390-large"}`);
