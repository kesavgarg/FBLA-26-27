// Close-up of the Relax dandelion: node presentation/tools/dandelion-shot.mjs out.png "3 min"
import { chromium } from "@playwright/test";
const [out, len = "1 min"] = process.argv.slice(2);
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
await p.goto("http://localhost:3000/relax");
await p.evaluate(() => document.getElementById("breathe")?.scrollIntoView());
await p.getByText(len, { exact: true }).click();
await p.getByRole("button", { name: "Begin" }).click();
await p.waitForTimeout(7000);
const canvas = p.locator("#breathe canvas").first();
await canvas.screenshot({ path: out });
await b.close();
