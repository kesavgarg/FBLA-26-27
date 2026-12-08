// Clean screenshots of the local site for the slide deck (1440x900 @2x).
// Usage: node --env-file=.env.local presentation/tools/deck-shots.mjs <outDir> [nameRegex]
// Needs the local database and app running. Passwords come from .env.local.
import { chromium } from "@playwright/test";
import fs from "node:fs";

const B = "http://localhost:3000";
const OUT = process.argv[2];
const ONLY = process.argv[3] ? new RegExp(process.argv[3]) : null;
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();

const DOCTOR = process.env.DEMO_DOCTOR_EMAIL ?? "doctor@goodson-demo.example";
const passwordFor = (email) => (email === DOCTOR && process.env.DEMO_DOCTOR_PASSWORD) || process.env.DEMO_USER_PASSWORD;

async function as(email, { width = 1440, height = 900 } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  if (email) {
    await page.goto(B + "/login");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(passwordFor(email));
    await page.getByRole("button", { name: "Sign in with password" }).click();
    await page.waitForURL((u) => !u.pathname.startsWith("/login"));
  }
  return { ctx, page };
}

async function shot(page, name, path, { wait = 600, before, full = false } = {}) {
  if (ONLY && !ONLY.test(name)) return;
  if (path) await page.goto(B + path);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.evaluate(() => document.fonts.ready);
  // hide the Next.js dev badge
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  if (before) await before(page);
  await page.waitForTimeout(wait);
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: full });
  console.log(name);
}

// Visitor
{
  const { ctx, page } = await as(null);
  await shot(page, "01-landing", "/");
  await shot(page, "02-login", "/login");
  await shot(page, "05-shop", "/shop");
  await shot(page, "06-shop-home-medical", "/shop?category=home_medical", { before: (p) => p.evaluate(() => window.scrollTo(0, 280)) });
  await shot(page, "07-services", "/services");
  await shot(page, "07b-help", "/help");
  await shot(page, "02b-register-errors", "/register", {
    before: async (p) => {
      await p.getByRole("button", { name: /Create account/i }).last().click();
    },
  });
  await shot(page, "12-relax-dandelion", "/relax", {
    wait: 9000,
    before: async (p) => {
      await p.evaluate(() => document.getElementById("breathe")?.scrollIntoView());
      await p.getByRole("button", { name: "Begin" }).click();
    },
  });
  await shot(page, "13-relax-orb", null, {
    wait: 3000,
    before: async (p) => {
      await p.getByText("Glass orb").click();
      await p.evaluate(() => document.getElementById("breathe")?.scrollIntoView());
    },
  });
  await shot(page, "14-relax-tide", null, {
    wait: 3000,
    before: async (p) => {
      await p.getByText("Night tide").click();
      await p.evaluate(() => document.getElementById("breathe")?.scrollIntoView());
    },
  });
  await shot(page, "15-accessibility", "/", {
    before: async (p) => {
      await p.getByRole("button", { name: /Accessibility/ }).first().click();
    },
  });
  await ctx.close();
}

// Phone
{
  const { ctx, page } = await as(null, { width: 390, height: 844 });
  await shot(page, "16-phone-dock", "/shop");
  await ctx.close();
}

// Customer
{
  const { ctx, page } = await as("margaret@goodson-demo.example");
  await shot(page, "03-dashboard", "/dashboard");
  await shot(page, "03b-dashboard-full", "/dashboard", { full: true });
  await shot(page, "04-profile", "/account");
  await shot(page, "04b-security", "/account/security");
  await shot(page, "08-product", "/shop/select-ibuprofen-200");
  if (!ONLY || ONLY.test("09-cart")) {
    for (const slug of ["select-vitamin-d3", "knee-brace-hinged"]) {
      await page.goto(B + "/shop/" + slug);
      await page.getByRole("button", { name: "Add to cart" }).click();
      await page.waitForTimeout(800);
    }
  }
  await shot(page, "09-cart", "/cart");
  await shot(page, "10-checkout", "/checkout");
  await shot(page, "11-orders", "/account/orders");
  await shot(page, "17-survey-goody", "/account/health/check", {
    before: async (p) => {
      await p.getByText("Headache", { exact: true }).click();
      await p.getByText("Cough", { exact: true }).click();
    },
  });
  await shot(page, "18-survey-goody-alarm", null, {
    before: async (p) => {
      await p.getByLabel("Chest pain or pressure").check();
      await p.evaluate(() => window.scrollTo(0, 0));
    },
  });
  await shot(page, "19-refills", "/account/prescriptions");
  await ctx.close();
}

// Doctor
{
  const { ctx, page } = await as(DOCTOR);
  await shot(page, "20-doctor-home", "/doctor");
  await shot(page, "21-doctor-prescriptions", "/staff/prescriptions");
  await shot(page, "22-doctor-products", "/staff/inventory");
  await shot(page, "23-team-chat", "/team");
  await ctx.close();
}

// Admin
{
  const { ctx, page } = await as("owner@goodson-demo.example");
  await shot(page, "24-admin-home", "/owner");
  await shot(page, "25-admin-team", "/team");
  await shot(page, "26-staff-queue", "/staff");
  await shot(page, "27-admin-reports", "/owner/reports");
  await shot(page, "28-admin-audit", "/owner/audit");
  await shot(page, "29-admin-users", "/owner/users");
  await ctx.close();
}

await browser.close();
