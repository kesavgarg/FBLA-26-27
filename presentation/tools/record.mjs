// Records the backup demo videos against the local production build.
// Usage (project root): node --env-file=.env.local presentation/tools/record.mjs presentation/backup-videos [clipRegex]
// Reset the demo first (presentation/tools/reset.mjs). Needs ffmpeg.
import { chromium } from "@playwright/test";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const B = "http://localhost:3000";
const OUT = process.argv[2];
const ONLY = process.argv[3] ? new RegExp(process.argv[3]) : null;
const RAW = path.join(OUT, "raw");
fs.mkdirSync(RAW, { recursive: true });
const PW = process.env.DEMO_USER_PASSWORD;
const browser = await chromium.launch();
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

// Caption bar + visible cursor, re-created on every page load from sessionStorage.
const OVERLAY = () => {
  const draw = () => {
    if (!document.body || document.getElementById("__cap")) return;
    const cap = document.createElement("div");
    cap.id = "__cap";
    cap.style.cssText = "position:fixed;left:50%;bottom:22px;transform:translateX(-50%);max-width:1100px;z-index:2147483647;background:rgba(14,34,53,.92);color:#fff;font:600 19px/1.35 Inter,system-ui,sans-serif;padding:12px 22px;border-radius:14px;box-shadow:0 8px 24px rgba(0,0,0,.25);pointer-events:none;text-align:center";
    const step = sessionStorage.getItem("__step") || "";
    cap.innerHTML = step ? `<span style="color:#A9D8F5;margin-right:10px">${step}</span>` : "";
    cap.append(document.createTextNode(sessionStorage.getItem("__cap") || ""));
    cap.style.opacity = sessionStorage.getItem("__cap") ? "1" : "0";
    const cur = document.createElement("div");
    cur.id = "__cur";
    const [x, y] = (sessionStorage.getItem("__pos") || "640,400").split(",");
    cur.style.cssText = `position:fixed;left:${x}px;top:${y}px;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;background:rgba(199,122,22,.85);border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.35);z-index:2147483647;pointer-events:none;transition:left .45s ease,top .45s ease,transform .15s`;
    document.body.append(cap, cur);
  };
  document.addEventListener("DOMContentLoaded", draw);
  new MutationObserver(draw).observe(document, { childList: true, subtree: true });
};

async function clip(name, title, fn) {
  if (ONLY && !ONLY.test(name)) return;
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, recordVideo: { dir: RAW, size: { width: 1280, height: 800 } } });
  await ctx.addInitScript(OVERLAY);
  const page = await ctx.newPage();
  const t0 = Date.now();
  const marks = { start: 0, end: null };
  try {
    await fn(page, helpers(page), () => (marks.start = (Date.now() - t0) / 1000), () => (marks.end = (Date.now() - t0) / 1000));
    console.log(`ok ${name}`);
  } catch (e) {
    console.log(`FAIL ${name}: ${e.message.split("\n")[0]}`);
  }
  if (marks.end === null) marks.end = (Date.now() - t0) / 1000 + 0.5;
  const video = page.video();
  await ctx.close();
  const webm = await video.path();
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-ss", String(Math.max(0, marks.start - 0.3)), "-to", String(marks.end), "-i", webm, "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "22", "-preset", "medium", "-movflags", "+faststart", "-metadata", `title=${title}`, path.join(OUT, `${name}.mp4`)]);
  fs.rmSync(webm);
}

function helpers(page) {
  const say = async (step, text, hold = 1600) => {
    if (page.url().startsWith("about:")) { await page.goto(B + "/login"); await page.waitForLoadState("networkidle"); }
    await page.evaluate(([s, t]) => {
      sessionStorage.setItem("__step", s); sessionStorage.setItem("__cap", t);
      document.getElementById("__cap")?.remove(); document.getElementById("__cur")?.remove();
    }, [step, text]);
    await page.evaluate(() => document.dispatchEvent(new Event("DOMContentLoaded")));
    await pause(hold);
  };
  const point = async (loc) => {
    const l = loc.first();
    await l.scrollIntoViewIfNeeded();
    const b = await l.boundingBox();
    const x = Math.round(b.x + b.width / 2), y = Math.round(b.y + b.height / 2);
    await page.evaluate(([x, y]) => { sessionStorage.setItem("__pos", `${x},${y}`); const c = document.getElementById("__cur"); if (c) { c.style.left = x + "px"; c.style.top = y + "px"; } }, [x, y]);
    await page.mouse.move(x, y, { steps: 6 }); // real hover too (the velour button puffs up)
    await pause(500);
  };
  const click = async (loc, after = 900) => {
    await point(loc);
    await page.evaluate(() => { const c = document.getElementById("__cur"); if (c) c.style.transform = "scale(.7)"; });
    await loc.first().click();
    await pause(150);
    await page.evaluate(() => { const c = document.getElementById("__cur"); if (c) c.style.transform = ""; }).catch(() => {});
    await pause(after);
  };
  const type = async (loc, text) => { await click(loc, 200); await loc.first().fill(""); await loc.first().pressSequentially(text, { delay: 28 }); await pause(500); };
  const go = async (url) => { await page.goto(B + url); await page.waitForLoadState("networkidle"); await pause(700); };
  const WHO = { margaret: "Margaret (customer)", daniel: "Daniel (customer)", doctor: "the doctor", pharmacist: "the pharmacist", owner: "the owner" };
  const signIn = async (email) => {
    if (page.url().startsWith("about:")) await go("/login");
    const saved = await page.evaluate(() => [sessionStorage.getItem("__step") || "", sessionStorage.getItem("__cap") || ""]);
    await say("Sign in", `Signing in as ${WHO[email.split("@")[0]]}`, 0);
    if (!page.url().endsWith("/login")) await go("/login");
    await click(page.getByLabel("Email"), 100);
    await page.getByLabel("Email").pressSequentially(email, { delay: 10 });
    await page.getByLabel("Password", { exact: true }).fill(PW);
    await pause(250);
    await click(page.getByRole("button", { name: "Sign in with password" }), 100);
    await page.waitForURL((u) => !u.pathname.startsWith("/login"));
    await page.waitForLoadState("networkidle");
    if (saved[1]) await say(saved[0], saved[1], 900);
  };
  const scroll = async (dy) => { await page.mouse.wheel(0, dy); await pause(900); };
  return { say, point, click, type, go, signIn, scroll };
}

// ───────── Main demo ─────────
await clip("01-customer-symptom-check", "Customer: passkey sign-in, shop, symptom check, send to doctor", async (page, h, start, end) => {
  // Off camera: a virtual Touch ID passkey for Margaret (a real fingerprint prompt can't be recorded).
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("WebAuthn.enable");
  await cdp.send("WebAuthn.addVirtualAuthenticator", { options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
  await h.signIn("margaret@goodson-demo.example");
  await h.go("/account/security");
  await page.getByRole("button", { name: "Add passkey with Touch ID" }).click();
  await page.getByText("Passkey added.").waitFor();
  await page.context().clearCookies();
  await h.go("/login");
  start();
  await h.say("Step 1", "Sign in with a passkey. On a real Mac this is Touch ID.", 1800);
  await h.click(page.getByRole("button", { name: "Sign in with passkey" }), 300);
  await page.waitForURL(/\/account$/);
  await pause(1500);
  await h.say("Step 2", "Browse the shop: search for “cough”.");
  await h.go("/shop");
  await h.type(page.locator("main").getByRole("searchbox"), "cough");
  await page.keyboard.press("Enter");
  await page.waitForLoadState("networkidle");
  await pause(1600);
  await h.click(page.locator("main ul li a").first(), 1800);
  await h.say("Step 3", "Health → Start a symptom check: Cough, no warning signs.");
  await h.go("/account/health/check");
  await h.click(page.getByText("Cough", { exact: true }));
  await h.click(page.getByLabel("None of these"));
  await h.click(page.getByRole("button", { name: "Continue" }));
  await h.say("Step 3", "Severity 8 out of 10.");
  const sev = page.getByLabel("How bad is it, from 1 to 10?");
  await h.point(sev);
  await sev.fill("8");
  await pause(900);
  await h.click(page.getByRole("button", { name: "Continue" }));
  await h.say("Step 4", "Optional Apple Watch step: preview the SIMULATED sample, then import it.");
  await h.click(page.getByRole("button", { name: "Preview sample data" }), 2200);
  await h.click(page.getByRole("button", { name: "Import this sample" }), 1500);
  await h.click(page.getByRole("button", { name: "Continue" }));
  await h.click(page.getByRole("button", { name: "See my next step" }));
  await page.getByRole("heading", { name: "A clinician should look at this" }).waitFor();
  await h.say("Step 5", "Result: a clinician should look at this. Send it to the doctor.", 1800);
  await h.type(page.getByLabel("Message to the doctor"), "Dry cough for several nights, keeping me awake. No fever.");
  await h.click(page.getByRole("button", { name: "Send to the doctor" }), 2200);
  end();
  // Off camera: remove the virtual passkey again.
  await h.go("/account/security");
  await page.getByRole("button", { name: /^Remove/ }).first().click();
  await page.getByText("Passkey removed.").waitFor();
});

await clip("02-doctor-approves", "Doctor reviews the request and approves", async (page, h, start, end) => {
  start();
  await h.say("Step 6", "Sign in as the doctor (a simulated prescriber).");
  await h.signIn("doctor@goodson-demo.example");
  await h.say("Step 6", "Margaret’s request is waiting in the inbox.");
  await h.click(page.locator("main").getByRole("link", { name: /Margaret Ellis/ }), 1500);
  await h.say("Step 7", "The doctor sees her symptoms, the simulated watch data, allergies and medicines.", 2600);
  await h.point(page.getByText(/penicillin/i));
  await h.say("Step 7", "Margaret is allergic to penicillin, so amoxicillin is blocked in the item list.", 2600);
  await page.getByLabel("Prescription item").selectOption({ label: "Benzonatate 100 mg capsules (Rx)" });
  await pause(900);
  await h.say("Step 7", "Approve Benzonatate with directions and a note for the patient.");
  await h.type(page.getByLabel("Directions on the label"), "Take 1 capsule by mouth up to three times daily as needed for cough.");
  await h.type(page.getByLabel("Note for the patient"), "Approved for a short course. Follow up if it lasts another week.");
  await h.click(page.getByRole("button", { name: "Approve and create prescription" }), 600);
  await page.getByText(/Prescription RX-\d{6}: Benzonatate/).waitFor();
  await h.say("Step 7", "Approved. A prescription now exists for Margaret only.", 2400);
  end();
});

await clip("03-customer-checkout", "Customer buys the approved item", async (page, h, start, end) => {
  start();
  await h.signIn("margaret@goodson-demo.example");
  await h.say("Step 8", "Back as Margaret: Doctor requests shows the approval.");
  await h.go("/account/consults");
  await pause(1200);
  await h.click(page.getByRole("link", { name: "Go to the prescription item" }), 1400);
  await h.say("Step 9", "The item is unlocked for her. Add it to the cart.");
  await h.click(page.getByRole("button", { name: "Add to cart" }), 1400);
  await h.say("Step 9", "Checkout: choose pickup and a time.");
  await h.go("/checkout");
  await pause(1200);
  await h.click(page.locator('label:has(input[name="slotId"]:not([disabled]))').first());
  await h.say("Step 9", "Place the order. The velour button puffs up; payment is simulated.", 1000);
  await h.point(page.getByRole("button", { name: /Place order/ }));
  await pause(1400);
  await h.click(page.getByRole("button", { name: /Place order/ }), 600);
  await page.waitForURL(/placed=1/);
  await page.waitForLoadState("networkidle");
  await h.say("Step 9", "Order placed, with its own order number and a live tracker.", 2600);
  end();
});

await clip("04-staff-fulfills", "Pharmacist prepares the order", async (page, h, start, end) => {
  start();
  await h.say("Step 10", "Sign in as the pharmacist. The new order is at the top of the queue.");
  await h.signIn("pharmacist@goodson-demo.example");
  await pause(1000);
  await h.click(page.locator("main").getByRole("link", { name: /^Open GD-/ }).first(), 1400);
  await h.say("Step 11", "The safety check is green: no allergy or interaction problems.", 2200);
  await h.click(page.getByRole("button", { name: "Mark as “Being prepared”" }), 1400);
  await h.click(page.getByRole("button", { name: "Mark as “Ready for pickup”" }), 1400);
  await h.say("Step 11", "Marked ready for pickup. The customer is told automatically.", 2200);
  end();
});

await clip("05-ready-and-owner", "Customer sees Ready; owner sees it in analytics and the audit log", async (page, h, start, end) => {
  start();
  await h.signIn("margaret@goodson-demo.example");
  await h.say("Step 12", "As Margaret: the order now says Ready for pickup, with the pharmacist’s name.");
  await h.go("/account/orders");
  await h.click(page.locator("main").getByRole("link", { name: /View order/ }).first(), 1600);
  await h.scroll(500);
  await pause(1200);
  await page.context().clearCookies();
  await h.signIn("owner@goodson-demo.example");
  await h.say("Step 13", "As the owner: today’s order shows in the overview…");
  await pause(1200);
  await h.scroll(450);
  await h.say("Step 13", "…and the audit log shows every step, by whom and when.");
  await h.go("/owner/audit");
  await pause(2400);
  end();
});

// ───────── Alternative demos (for questions) ─────────
await clip("06-emergency-screen", "Red-flag symptom goes to the emergency screen", async (page, h, start, end) => {
  start();
  await h.say("Safety", "A red-flag answer skips the shop entirely.");
  await h.signIn("daniel@goodson-demo.example");
  await h.go("/account/health/check");
  await h.click(page.getByText("Headache", { exact: true }));
  await h.click(page.getByLabel("Chest pain or pressure"));
  await h.click(page.getByRole("button", { name: "See my next step" }), 600);
  await page.getByRole("heading", { name: "Call 911 now" }).waitFor();
  await h.say("Safety", "Emergency screen: call 911. No products, no doctor request.", 3000);
  end();
});

await clip("07-allergy-block", "An item the customer is allergic to can't be bought", async (page, h, start, end) => {
  start();
  await h.say("Safety", "Margaret is allergic to aspirin.");
  await h.signIn("margaret@goodson-demo.example");
  await h.go("/shop/select-aspirin-81");
  await h.point(page.getByText("Blocked for your safety").first());
  await h.say("Safety", "Blocked for your safety. The database checks this again at checkout.", 3000);
  await h.say("Safety", "Prescription items stay locked until a doctor approves them.");
  await h.go("/shop/rx-amoxicillin-500");
  await pause(2600);
  end();
});

await clip("08-denied-consult", "Doctor asks for information, then denies", async (page, h, start, end) => {
  start();
  await h.say("Doctor", "Daniel asked for an antibiotic for a mild cough. The doctor asks a question first.");
  await h.signIn("doctor@goodson-demo.example");
  await h.click(page.locator("main").getByRole("link", { name: /Daniel Ortiz/ }), 1400);
  await h.click(page.getByText("Ask for information"));
  await h.type(page.getByLabel("Question for the patient"), "Have you had a fever above 100.4°F at any point?");
  await h.click(page.getByRole("button", { name: "Send question" }), 1600);
  await page.context().clearCookies();
  await h.say("Customer", "Daniel answers from his Doctor requests page.");
  await h.signIn("daniel@goodson-demo.example");
  await h.go("/account/consults");
  await h.type(page.getByLabel("Your answer"), "No fever at all, just the cough.");
  await h.click(page.getByRole("button", { name: "Send answer" }), 1600);
  await page.context().clearCookies();
  await h.say("Doctor", "An antibiotic won’t help a viral cough, so the doctor denies it.");
  await h.signIn("doctor@goodson-demo.example");
  await h.click(page.locator("main").getByRole("link", { name: /Daniel Ortiz/ }), 1400);
  await h.click(page.getByText("Deny", { exact: true }));
  await h.type(page.getByLabel("Note for the patient"), "An antibiotic won't help a viral cough. Try honey lozenges and rest.");
  await h.click(page.getByRole("button", { name: "Deny request" }), 1800);
  await page.context().clearCookies();
  await h.say("Customer", "Daniel sees the decision, and the item stays locked.");
  await h.signIn("daniel@goodson-demo.example");
  await h.go("/account/consults");
  await pause(2400);
  end();
});

await clip("09-invalid-input", "Input validation: too many items, no pickup time, ZIP outside the area", async (page, h, start, end) => {
  start();
  await h.say("Validation", "Asking for more than is in stock is caught in the cart.");
  await h.signIn("daniel@goodson-demo.example");
  await h.go("/shop/digital-thermometer");
  await h.click(page.getByRole("button", { name: "Add to cart" }), 1200);
  await h.go("/cart");
  const qty = page.getByLabel(/Quantity for Goodson Select Digital Thermometer/);
  await h.click(qty, 200);
  await qty.fill("5");
  await h.click(page.getByRole("button", { name: "Update" }).first(), 2200);
  await h.say("Validation", "Placing an order without a pickup time says exactly what’s missing.");
  await h.go("/checkout");
  await pause(1000);
  await h.click(page.getByRole("button", { name: /Place order/ }), 2200);
  await h.say("Validation", "Delivery outside the Cumming area is refused.");
  await h.click(page.getByLabel(/Home delivery/));
  await h.type(page.getByLabel("Street address", { exact: true }), "1 Hollywood Blvd");
  await h.type(page.getByLabel("ZIP code", { exact: true }), "90210");
  await h.click(page.getByRole("button", { name: /Place order/ }), 2600);
  end();
  await h.go("/cart");
  await page.getByRole("button", { name: /Remove/ }).first().click();
});

await clip("10-reports-and-help", "Owner reports and the help assistant", async (page, h, start, end) => {
  start();
  await h.say("Reports", "The owner builds a report: pick dates, group by category, choose columns.");
  await h.signIn("owner@goodson-demo.example");
  await h.go("/owner/reports");
  await h.click(page.getByText("Category", { exact: true }).first());
  await h.click(page.getByRole("button", { name: "Update report" }), 2000);
  await h.point(page.getByRole("link", { name: "Download CSV" }));
  await h.say("Reports", "Download it as a CSV for Excel, or print and save it as a PDF.", 2400);
  await h.say("Help", "The help assistant answers questions in English…");
  await h.go("/help");
  await h.type(page.locator("#help-question"), "How do I cancel an order?");
  await page.keyboard.press("Enter");
  await pause(2400);
  await h.say("Help", "…and in Spanish.");
  await h.type(page.locator("#help-question"), "¿Cómo cancelo un pedido?");
  await page.keyboard.press("Enter");
  await pause(2800);
  end();
});

await browser.close();
fs.rmSync(RAW, { recursive: true, force: true });

// The full main demo: clips 01–05 joined.
if (!ONLY || ONLY.test("00")) {
  const list = path.join(OUT, "concat.txt");
  fs.writeFileSync(list, ["01", "02", "03", "04", "05"].map((n) => `file '${path.resolve(OUT, fs.readdirSync(OUT).find((f) => f.startsWith(n + "-")))}'`).join("\n"));
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", list, "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "22", "-movflags", "+faststart", "-metadata", "title=Goodson Drug Co. main demo (backup)", path.join(OUT, "00-full-main-demo.mp4")]);
  fs.rmSync(list);
  console.log("ok 00-full-main-demo");
}
