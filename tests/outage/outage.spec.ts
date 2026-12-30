import { expect, test } from "@playwright/test";

/** What visitors see when the database can't be reached at all. */

test("home and shop show the saved catalog and say so", async ({ page }) => {
  expect((await page.goto("/"))?.status()).toBe(200);
  await expect(page.getByText("Showing our saved catalog")).toBeVisible();

  expect((await page.goto("/shop"))?.status()).toBe(200);
  await expect(page.getByText("Showing our saved catalog")).toBeVisible();
  await expect(page.getByText("48 products")).toBeVisible();
  // Old stock counts would be wrong, so none are shown.
  await expect(page.getByText(/in stock|sold out/i)).toHaveCount(0);
});

test("search still works", async ({ page }) => {
  await page.goto("/shop?q=thermomter");
  await expect(page.getByText(/Showing results for “thermometer”/)).toBeVisible();
  await expect(page.getByRole("link", { name: /thermometer/i }).first()).toBeVisible();
});

test("a product page opens but can't be bought", async ({ page }) => {
  expect((await page.goto("/shop/digital-thermometer"))?.status()).toBe(200);
  await expect(page.getByText("ordering is paused", { exact: false })).toBeVisible();
  await expect(page.getByRole("button", { name: "Add to cart" })).toHaveCount(0);
});

test("the notice is in Spanish for Spanish readers", async ({ page }) => {
  await page.goto("/shop");
  await page.getByRole("button", { name: /español|^ES$/i }).first().click();
  await expect(page.getByText("Mostrando nuestro catálogo guardado")).toBeVisible();
});

test("signing in blames the connection, not the password", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("someone@goodson-demo.example");
  await page.getByLabel("Password", { exact: true }).fill("any-password-123");
  await page.getByRole("button", { name: "Sign in with password" }).click();
  await expect(page.getByText("We can’t reach our database right now", { exact: false })).toBeVisible();
});

test("private pages stay closed", async ({ page }) => {
  await page.goto("/owner");
  await expect(page.getByText("Business overview")).toHaveCount(0);
});

test("the health check reports the problem", async ({ request }) => {
  const response = await request.get("/api/health");
  expect(response.status()).toBe(503);
  expect(await response.json()).toEqual({ database: "unreachable" });
});
