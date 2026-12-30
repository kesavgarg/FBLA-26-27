import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { DEMO, resetDemo, signInWithPassword } from "./helpers";

/** Spelling help, the budget helper, buy it again, the receipt, the restock forecast. */
test.describe.configure({ mode: "serial" });
test.beforeAll(resetDemo);

async function addToCart(page: Page, slug: string) {
  await page.goto(`/shop/${slug}`);
  await page.getByRole("button", { name: "Add to cart" }).click();
  await expect(page.getByText("Added to your cart.")).toBeVisible();
}

test("a misspelled search still finds the product and says what it did", async ({ page }) => {
  await page.goto("/shop?q=thermomter");
  await expect(page.getByText("No exact match for “thermomter”. Showing results for “thermometer”.")).toBeVisible();
  await expect(page.getByRole("link", { name: /thermometer/i }).first()).toBeVisible();
});

test("over the spending limit: shows the smallest change, then applies it", async ({ page }) => {
  await signInWithPassword(page, DEMO.daniel);
  await addToCart(page, "select-acetaminophen-500"); // $7.99
  await addToCart(page, "digital-thermometer"); // $12.99

  await page.goto("/cart");
  await page.getByLabel("Limit", { exact: false }).fill("15");
  await page.getByRole("button", { name: "Save limit" }).click();

  // $12.99 + 7% tax = $13.90 fits $15 and keeps more than the $7.99 item would.
  const helper = page.getByRole("region", { name: "Fit my cart to my limit" });
  await expect(helper).toContainText("$13.90");
  await expect(helper.getByRole("listitem")).toHaveCount(1);
  await expect(helper.getByRole("listitem")).toContainText(/Remove .*Acetaminophen/);

  await helper.getByRole("button", { name: "Make these changes" }).click();
  await expect(helper).toHaveCount(0);
  await expect(page.locator("dl").first()).toContainText("$13.90");
  await expect(page.getByRole("link", { name: "Go to checkout" })).toBeVisible();
});

test("buy it again fills the cart from a past order; the receipt prints alone", async ({ page }) => {
  await signInWithPassword(page, DEMO.daniel);
  await page.goto("/account/orders");
  await page.locator("section[aria-labelledby=past-orders] a").first().click();
  await expect(page).toHaveURL(/\/account\/orders\/[0-9a-f-]+/);

  await page.getByRole("button", { name: "Buy it again" }).click();
  await expect(page.getByText("Added to your cart:", { exact: false })).toBeVisible();

  await expect(page.getByRole("heading", { name: /^Receipt/ })).toBeHidden();
  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("heading", { name: /^Receipt/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Buy it again" })).toBeHidden();
});

test("owner restock forecast lists sold-out items first and exports them", async ({ page }) => {
  await signInWithPassword(page, DEMO.owner);
  await page.goto("/owner/restock");
  await expect(page.locator("tbody tr").first()).toContainText("Sold out");

  const waiting = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download order list" }).click();
  const csv = readFileSync(await (await waiting).path(), "utf8");
  expect(csv).toContain('"Product","In stock","Units sold","Days left","Order quantity"');
  expect(csv).toMatch(/Loratadine/);
});

test("customers can't open or export the restock forecast", async ({ page }) => {
  await signInWithPassword(page, DEMO.daniel);
  await page.goto("/owner/restock");
  await expect(page.getByRole("heading", { name: "Restock forecast" })).toHaveCount(0);
  const response = await page.request.get("/owner/restock/export?from=2026-12-01&to=2026-12-02");
  expect(response.headers()["content-type"] ?? "").not.toContain("text/csv");
});

test("health check answers ok, and security headers are sent", async ({ request }) => {
  const response = await request.get("/api/health");
  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({ database: "ok" });
  expect(response.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
});
