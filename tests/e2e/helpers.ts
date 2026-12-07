import { expect, type Page } from "@playwright/test";
import globalSetup from "./global-setup";

/** Demo accounts created by scripts/seed-demo-users.mjs. */
export const DEMO = {
  owner: "owner@goodson-demo.example",
  staff: "pharmacist@goodson-demo.example",
  // The presentation doctor login can be set in .env.local (DEMO_DOCTOR_EMAIL).
  doctor: process.env.DEMO_DOCTOR_EMAIL?.toLowerCase() ?? "doctor@goodson-demo.example",
  margaret: "margaret@goodson-demo.example",
  daniel: "daniel@goodson-demo.example",
} as const;

export function demoPassword(email?: string): string {
  if (email && email === DEMO.doctor && process.env.DEMO_DOCTOR_PASSWORD) return process.env.DEMO_DOCTOR_PASSWORD;
  const password = process.env.DEMO_USER_PASSWORD;
  if (!password) throw new Error("Set DEMO_USER_PASSWORD (run tests with: npm run test:e2e)");
  return password;
}

/** Sign in with the email + password fallback form. */
export async function signInWithPassword(page: Page, email: string, password = demoPassword(email)) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in with password" }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

/**
 * Give the browser a virtual passkey device (Chrome DevTools Protocol).
 * It behaves like Touch ID that always succeeds — real Touch ID cannot be
 * automated, so it is checked by hand (see docs/testing.md).
 */
export async function addVirtualAuthenticator(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("WebAuthn.enable");
  const { authenticatorId } = await cdp.send("WebAuthn.addVirtualAuthenticator", {
    options: {
      protocol: "ctap2",
      transport: "internal",
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });
  return { cdp, authenticatorId };
}

/**
 * Restore the demo data (local database only). Call in beforeAll of any
 * test file that changes stock, carts or orders, so files don't depend on
 * the order they run in.
 */
export async function resetDemo() {
  await globalSetup();
}
