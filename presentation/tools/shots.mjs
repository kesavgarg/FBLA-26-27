// Annotated screenshots of the local site for the website guide and the deck.
// Usage: node --env-file=.env.local presentation/tools/shots.mjs <outDir> [nameRegex]
// NOMARK=1 gives clean screenshots without the numbered callouts.
// Reset the demo first (presentation/tools/reset.mjs): it places an order and a consult.
import { chromium } from "@playwright/test";
import fs from "node:fs";

const B = "http://localhost:3000";
const OUT = process.argv[2];
const ONLY = process.argv[3] ? new RegExp(process.argv[3]) : null;
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const failures = [];

async function context(email, { width = 1280, height = 800, display } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2 });
  if (display) await ctx.addCookies([{ name: "gd_display", value: display, url: B }]);
  const page = await ctx.newPage();
  if (email) {
    await page.goto(B + "/login");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(process.env.DEMO_USER_PASSWORD);
    await page.getByRole("button", { name: "Sign in with password" }).click();
    await page.waitForURL((u) => !u.pathname.startsWith("/login"));
  }
  return { ctx, page };
}

/** Numbered amber callouts around each locator, numbered in order of those found. */
async function mark(page, locs) {
  if (process.env.NOMARK) locs = [];
  await page.evaluate(() => document.getElementById("__marks")?.remove());
  const boxes = [];
  for (const loc of locs) {
    const l = loc.first();
    await l.scrollIntoViewIfNeeded({ timeout: 3000 }).catch(() => {});
    const b = await l.boundingBox({ timeout: 3000 }).catch(() => null);
    const sy = await page.evaluate(() => window.scrollY);
    boxes.push(b ? { x: b.x, y: b.y + sy, w: b.width, h: b.height } : null);
  }
  await page.evaluate((boxes) => {
    const root = document.createElement("div");
    root.id = "__marks";
    root.style.cssText = "position:absolute;left:0;top:0;width:0;height:0;z-index:2147483646;pointer-events:none";
    boxes.filter(Boolean).forEach((b, i) => {
      const r = document.createElement("div");
      r.style.cssText = `position:absolute;left:${b.x - 5}px;top:${b.y - 5}px;width:${b.w + 10}px;height:${b.h + 10}px;border:3px solid #C77A16;border-radius:12px;box-shadow:0 0 0 4px rgba(199,122,22,.18)`;
      const n = document.createElement("div");
      n.textContent = String(i + 1);
      n.style.cssText = `position:absolute;left:${Math.max(2, b.x - 17)}px;top:${Math.max(2, b.y - 17)}px;width:30px;height:30px;border-radius:50%;background:#C77A16;color:#fff;font:700 16px/30px Inter,system-ui,sans-serif;text-align:center;box-shadow:0 2px 6px rgba(0,0,0,.25);border:2px solid #fff`;
      root.append(r, n);
    });
    document.body.append(root);
  }, boxes);
  return boxes.map(Boolean);
}

/** region: "top" = first screen; "full" = below the header down to the footer; or a locator. */
async function shot(page, name, { marks = [], region = "top", height } = {}) {
  if (ONLY && !ONLY.test(name)) return;
  try {
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.evaluate(() => document.fonts.ready);
    await page.addStyleTag({ content: "header{position:relative!important;top:auto!important}" });
    const found = await mark(page, marks);
    const vw = page.viewportSize().width;
    let clip;
    if (region === "top") {
      await page.evaluate(() => window.scrollTo(0, 0));
      clip = { x: 0, y: 0, width: vw, height: Math.min(height ?? 800, page.viewportSize().height) };
    } else if (region === "full") {
      const [top, h] = await page.evaluate(() => [document.querySelector("header")?.getBoundingClientRect().bottom + window.scrollY, document.querySelector("footer")?.offsetTop ?? document.documentElement.scrollHeight]);
      clip = { x: 0, y: top, width: vw, height: Math.min(h - top, height ?? 2400) };
    } else {
      const b = await region.first().boundingBox();
      const sy = await page.evaluate(() => window.scrollY);
      const y = Math.max(0, b.y + sy - 32);
      clip = { x: 0, y, width: vw, height: Math.min(height ?? 1400, b.height + 64) };
    }
    await page.screenshot({ path: `${OUT}/${name}.png`, clip, fullPage: true });
    const missing = found.map((f, i) => (f ? null : i + 1)).filter(Boolean);
    console.log(`ok ${name}${missing.length ? ` (missing marks ${missing.join(",")})` : ""}`);
  } catch (e) {
    failures.push(name);
    console.log(`FAIL ${name}: ${e.message.split("\n")[0]}`);
  } finally {
    await page.evaluate(() => document.getElementById("__marks")?.remove()).catch(() => {});
  }
}

const main = (p) => p.locator("main");
const header = (p) => p.locator("header").first();

// ───────────── Public pages ─────────────
{
  const { ctx, page } = await context(null);
  await page.goto(B + "/");
  await shot(page, "01-home", {
    marks: [
      page.getByRole("link", { name: /\(home\)/ }),
      page.getByRole("group", { name: "Language" }),
      header(page).getByRole("button", { name: "Accessibility" }),
      header(page).getByRole("link", { name: "Sign in" }),
      header(page).getByRole("button", { name: "Menu" }),
      main(page).getByRole("link", { name: "Create an account" }),
    ],
  });
  await header(page).getByRole("button", { name: "Accessibility" }).click();
  await page.waitForTimeout(300);
  await shot(page, "02-accessibility-menu", {
    marks: [0, 1, 2, 3].map((i) => page.locator("#a11y-panel [role=switch]").nth(i)),
    height: 700,
  });
  await page.keyboard.press("Escape");

  await page.goto(B + "/shop");
  await shot(page, "03-shop", {
    marks: [main(page).getByRole("searchbox"), main(page).locator("nav").first(), main(page).getByRole("combobox"), main(page).getByRole("link", { name: /Family First Aid Kit/ }), main(page).getByText("Only 3 left").first()],
  });

  await page.goto(B + "/about");
  await shot(page, "04-about", {});
  await shot(page, "05-about-timeline", { region: page.getByRole("heading", { name: "Milestones" }).locator(".."), height: 900 });

  await page.goto(B + "/help");
  await page.locator("#help-question").fill("How do I refill a prescription?");
  await page.locator("#help-question").press("Enter");
  await page.waitForTimeout(500);
  const assistant = page.getByRole("region", { name: "Ask the help assistant" });
  await shot(page, "06-help-assistant", {
    region: assistant,
    marks: [page.locator("#help-question"), assistant.getByText("How do I refill a prescription?").last(), assistant.getByRole("link", { name: /Go there/ })],
    height: 1100,
  });

  await page.goto(B + "/login");
  await shot(page, "07-login", {
    marks: [main(page).getByRole("button", { name: "Sign in with passkey" }), main(page).getByLabel("Email"), main(page).getByRole("button", { name: "Sign in with password" }), main(page).getByRole("link", { name: "Recover your account" })],
  });
  await ctx.close();
}

// Phone: the ☰ menu.
{
  const { ctx, page } = await context("margaret@goodson-demo.example", { width: 390, height: 800 });
  await page.goto(B + "/account");
  await page.getByRole("button", { name: "Menu" }).click();
  await page.waitForTimeout(400);
  await shot(page, "08-phone-menu", { marks: [page.getByRole("dialog", { name: "Menu" }).getByRole("list"), page.getByRole("dialog").getByRole("group", { name: "Language" }), page.getByRole("dialog").getByRole("button", { name: "Sign out" }), page.getByRole("button", { name: "Close menu" })] });
  await ctx.close();
}

// Big cursor.
{
  const { ctx, page } = await context(null, { display: "l0c0m0k1" });
  await page.goto(B + "/shop");
  await page.mouse.move(300, 300);
  const card = page.getByRole("link", { name: /Family First Aid Kit/ });
  await card.scrollIntoViewIfNeeded();
  const b = await card.boundingBox();
  await page.mouse.move(b.x + 80, b.y + 60, { steps: 12 });
  await page.waitForTimeout(800);
  if (!ONLY || ONLY.test("09-big-cursor")) {
    await page.screenshot({ path: `${OUT}/09-big-cursor.png`, clip: { x: Math.max(0, b.x - 40), y: Math.max(0, b.y - 30), width: 760, height: 420 } });
    console.log("ok 09-big-cursor");
  }
  await ctx.close();
}

// ───────────── Customer (Margaret) ─────────────
{
  const { ctx, page } = await context("margaret@goodson-demo.example");
  await page.goto(B + "/account");
  await shot(page, "10-account", {
    marks: [
      header(page).getByRole("link", { name: /cart/i }),
      main(page).getByRole("link", { name: /Shop essentials/ }),
      main(page).getByRole("link", { name: /Refill a prescription/ }),
      main(page).getByRole("link", { name: /Your orders/ }),
      main(page).getByRole("link", { name: /Symptom check/ }),
      main(page).getByRole("link", { name: /Doctor requests/ }),
      main(page).getByRole("link", { name: /Security/ }),
    ],
  });

  await page.goto(B + "/shop/select-acetaminophen-500");
  await shot(page, "11-product", { marks: [main(page).getByText(/\$\d+\.\d\d/).first(), main(page).getByLabel(/Quantity/).first(), main(page).getByRole("button", { name: "Add to cart" })] });
  await page.getByRole("button", { name: "Add to cart" }).click();
  await page.getByText("Added to your cart.").waitFor();
  await page.goto(B + "/shop/digital-thermometer");
  await page.getByRole("button", { name: "Add to cart" }).click();
  await page.getByText("Added to your cart.").waitFor();

  await page.goto(B + "/shop/select-aspirin-81");
  await shot(page, "12-allergy-block", { marks: [main(page).getByText("Blocked for your safety").first()] });
  await page.goto(B + "/shop/rx-benzonatate-100");
  await shot(page, "13-rx-locked", { marks: [main(page).getByText(/can only be bought after a prescriber approves it/).first()] });

  await page.goto(B + "/cart");
  await shot(page, "14-cart", {
    region: "full",
    height: 1500,
    marks: [
      main(page).getByLabel(/Quantity for/).first(),
      main(page).getByRole("button", { name: "Update" }).first(),
      main(page).getByRole("button", { name: /Remove/ }).first(),
      main(page).locator("dl").first(),
      main(page).getByRole("link", { name: "Go to checkout" }),
      main(page).getByText(/spending limit/i).first(),
    ],
  });

  await page.goto(B + "/checkout");
  await page.waitForTimeout(1500); // let the velour button draw
  await shot(page, "15-checkout", {
    region: "full",
    height: 1700,
    marks: [main(page).getByLabel(/Pickup at the pharmacy/), main(page).getByLabel(/Home delivery/), main(page).locator('label:has(input[name="slotId"]:not([disabled]))').first(), main(page).getByRole("button", { name: /Place order/ })],
  });
  await main(page).getByRole("button", { name: /Place order/ }).click();
  await page.getByText("Choose a pickup time.").first().waitFor();
  await shot(page, "16-checkout-error", { region: main(page).getByText("Choose a pickup time.").first().locator("xpath=ancestor::fieldset[1]"), height: 900, marks: [main(page).getByText("Choose a pickup time.").first()] });
  await page.locator('label:has(input[name="slotId"]:not([disabled]))').first().click();
  await main(page).getByRole("button", { name: /Place order/ }).click();
  await page.waitForURL(/placed=1/);
  await shot(page, "17-order-placed", { region: "full", height: 1500, marks: [main(page).locator("p.tabular").filter({ hasText: /^GD-/ }).first(), main(page).getByRole("list").first(), main(page).getByRole("button", { name: "Cancel order" })] });

  await page.goto(B + "/account/prescriptions");
  await shot(page, "18-prescriptions", { region: "full", height: 1500, marks: [main(page).getByRole("button", { name: "Request refill" }), main(page).getByText(/expired/i).first(), main(page).getByText(/No refills left|no refills/i).first()] });

  await page.goto(B + "/account/health");
  await shot(page, "19-health", { region: "full", height: 1600, marks: [main(page).getByRole("link", { name: "Start a symptom check" }), main(page).getByRole("heading", { name: "Symptom journal" }), main(page).getByRole("button", { name: "Add allergy" })] });

  await page.goto(B + "/account/health/check");
  await page.getByText("Cough", { exact: true }).click();
  await shot(page, "20-check-step1", { region: "full", height: 1400, marks: [main(page).getByText("Cough", { exact: true }), main(page).getByLabel("None of these"), main(page).getByRole("button", { name: "Continue" })] });
  await page.getByLabel("None of these").check();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("How bad is it, from 1 to 10?").fill("8");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Preview sample data" }).click();
  await page.getByText("Simulated sample").first().waitFor();
  await shot(page, "21-watch-sample", { region: "full", height: 1500, marks: [main(page).getByText("Simulated sample").first(), main(page).getByRole("button", { name: "Import this sample" })] });
  await page.getByRole("button", { name: "Import this sample" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "See my next step" }).click();
  await page.getByRole("heading", { name: "A clinician should look at this" }).waitFor();
  await page.getByLabel("Message to the doctor").fill("Dry cough for several nights, keeping me awake. No fever. (Fictional.)");
  await shot(page, "22-check-result", { region: "full", height: 1500, marks: [main(page).getByRole("heading", { name: "A clinician should look at this" }), main(page).getByLabel("Message to the doctor"), main(page).getByRole("button", { name: "Send to the doctor" })] });
  await page.getByRole("button", { name: "Send to the doctor" }).click();
  await page.getByText("Sent. The doctor will review your request.").waitFor();

  await page.goto(B + "/account/consults");
  await shot(page, "23-consults", { region: "full", height: 1300 });

  await page.goto(B + "/account/health/check");
  await page.getByText("Headache", { exact: true }).click();
  await page.getByLabel("Chest pain or pressure").check();
  await page.getByRole("button", { name: "See my next step" }).click();
  await page.getByRole("heading", { name: "Call 911 now" }).waitFor();
  await shot(page, "24-emergency", { marks: [main(page).getByRole("heading", { name: "Call 911 now" }), main(page).getByRole("link", { name: "Call 911" })] });

  await page.goto(B + "/account/security");
  await shot(page, "25-security", { marks: [main(page).getByRole("button", { name: "Add passkey with Touch ID" })] });
  await ctx.close();
}

// ───────────── Doctor ─────────────
{
  const { ctx, page } = await context("doctor@goodson-demo.example");
  await shot(page, "30-doctor-inbox", { marks: [main(page).getByRole("heading", { name: "Waiting for review" }), main(page).getByRole("link", { name: /Margaret Ellis/ }).first(), main(page).getByRole("heading", { name: "Decision history" })] });
  await main(page).getByRole("link", { name: /Margaret Ellis/ }).first().click();
  await page.getByText("Watch data (simulated sample)").waitFor();
  await shot(page, "31-doctor-review", {
    region: "full",
    height: 2200,
    marks: [main(page).getByText("Watch data (simulated sample)"), main(page).getByText(/penicillin/i).first(), main(page).getByText("Ask for information"), main(page).getByLabel("Prescription item"), main(page).getByRole("button", { name: "Approve and create prescription" })],
  });
  await ctx.close();
}

// ───────────── Staff ─────────────
{
  const { ctx, page } = await context("pharmacist@goodson-demo.example");
  await shot(page, "40-staff-queue", {
    marks: [main(page).getByRole("navigation").first(), main(page).getByRole("link", { name: /Low or out of stock/ }), main(page).getByRole("combobox").first(), main(page).locator('input[name="q"]'), main(page).getByRole("link", { name: /^Open GD-/ }).first()],
  });
  await main(page).getByRole("link", { name: /^Open GD-/ }).first().click();
  await page.waitForLoadState("networkidle");
  await shot(page, "41-staff-order", { region: "full", height: 1900, marks: [main(page).getByText(/Safety check/i).first(), main(page).getByRole("button", { name: /Mark as/ }).first(), main(page).getByRole("button", { name: /Send/ }).first()] });
  await page.goto(B + "/staff/inventory");
  await shot(page, "42-staff-inventory", { marks: [main(page).getByText(/low or out of stock/i).first(), main(page).getByLabel(/^Stock for/).first(), main(page).getByLabel(/^Price for/).first(), main(page).getByRole("button", { name: "Save" }).first()] });
  await ctx.close();
}

// ───────────── Owner ─────────────
{
  const { ctx, page } = await context("owner@goodson-demo.example");
  await page.goto(B + "/owner");
  await shot(page, "50-owner-overview", { region: "full", height: 1500, marks: [main(page).getByRole("navigation").first(), main(page).getByRole("link", { name: "Last 7 days" }), main(page).getByText("Simulated revenue").first(), main(page).getByRole("group", { name: "Orders per day" })] });
  await page.goto(B + "/owner/reports?group=category");
  await shot(page, "51-owner-reports", { region: "full", height: 1500, marks: [main(page).getByRole("link", { name: "Download CSV" }), main(page).getByRole("button", { name: "Print or save as PDF" }), main(page).getByText(/Group by/i).first(), main(page).getByRole("button", { name: "Update report" }), main(page).locator("table").first()] });
  await page.goto(B + "/owner/audit");
  await shot(page, "52-owner-audit", { marks: [main(page).getByRole("combobox").first(), main(page).getByRole("button", { name: "Filter" })] });
  await page.goto(B + "/owner/users");
  await shot(page, "53-owner-users", { marks: [main(page).getByRole("combobox").first(), main(page).getByRole("button", { name: "Save role" }).first()] });
  await page.goto(B + "/owner/settings");
  await shot(page, "54-owner-settings", { region: "full", height: 1400, marks: [main(page).locator('input[name="taxRate"]'), main(page).locator('input[name="deliveryFee"]'), main(page).getByRole("button", { name: "Save settings" })] });
  await page.goto(B + "/owner/usability");
  await shot(page, "55-owner-usability", { region: "full", height: 1700, marks: [main(page).locator('input[name="participantCode"]'), main(page).locator('input[name="consent"]'), main(page).getByRole("button", { name: "Record session" })] });
  await page.goto(B + "/owner/demo");
  await shot(page, "56-owner-presenter", { region: "full", height: 2400, marks: [main(page).getByRole("heading", { name: "The 7 minutes" }), main(page).getByRole("button", { name: "Reset demo data" }), main(page).getByRole("heading", { name: /Main demonstration/ }), main(page).getByRole("heading", { name: "Alternative demonstrations" })] });
  await ctx.close();
}

await browser.close();
console.log(failures.length ? `\n${failures.length} failed: ${failures.join(", ")}` : "\nall shots ok");
