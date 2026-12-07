import { expect, test, type Page } from "@playwright/test";
import { DEMO, resetDemo, signInWithPassword } from "./helpers";

/**
 * Features shaped by the Goodson partner call: glass tabs, the Relax page,
 * Goody on the symptom survey, the patient dashboard and team chat.
 */
test.beforeAll(async () => {
  await resetDemo();
});

async function switchUser(page: Page, email: string) {
  await page.context().clearCookies();
  await signInWithPassword(page, email);
}

test("phones get a glass tab dock at the bottom instead of a ☰ menu", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Menu" })).toHaveCount(0);
  const dock = page.getByRole("navigation", { name: "Main sections" }).last();
  await expect(dock).toBeVisible();
  const box = await dock.boundingBox();
  expect(box && box.y + box.height).toBeGreaterThan(700); // sits at the bottom
  await dock.getByRole("link", { name: "Shop" }).click();
  await expect(page).toHaveURL(/\/shop$/);
  await expect(dock.getByRole("link", { name: "Shop" })).toHaveAttribute("aria-current", "page");
});

test("shop categories are glass tabs that filter the list", async ({ page }) => {
  await page.goto("/shop");
  const tabs = page.getByRole("navigation", { name: "Category" });
  await tabs.getByRole("link", { name: "Home Medical" }).click();
  await expect(page).toHaveURL(/category=home_medical/);
  await expect(tabs.getByRole("link", { name: "Home Medical" })).toHaveAttribute("aria-current", "true");
  await expect(page.getByText("StrideEase Rollator Walker with Seat")).toBeVisible();
});

test("relax: the breathing studio guides you and the dandelion loses a seed each second", async ({ page }) => {
  await page.goto("/relax");
  await page.getByRole("button", { name: "Begin" }).click();
  await expect(page.getByText(/^(Breathe in|Breathe out)$/)).toBeVisible();
  await expect(page.getByText(/^5[0-9] seeds left$/)).toBeVisible({ timeout: 12_000 });
  await page.getByRole("button", { name: "End" }).click();
  await expect(page.getByText("Get comfortable")).toBeVisible();
  // other scenes and a routine
  await page.getByText("Night tide").click();
  await page.getByRole("tab", { name: /Gentle mobility/ }).click();
  await expect(page.getByRole("heading", { name: "Ankle pumps" })).toBeVisible();
});

test("signed-in customers land on their dashboard, not the home page", async ({ page }) => {
  await switchUser(page, DEMO.margaret);
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto("/");
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByText("Here’s your day at a glance.")).toBeVisible();
});

test("Goody's face follows the survey: worried for a red flag", async ({ page }) => {
  await switchUser(page, DEMO.margaret);
  await page.goto("/account/health/check");
  const goody = page.getByRole("img", { name: /Goody/ });
  await expect(goody).toHaveAttribute("aria-label", /happy/);
  await page.getByText("Headache", { exact: true }).click();
  await expect(goody).toHaveAttribute("aria-label", /calm/);
  await page.getByLabel("Chest pain or pressure").check();
  await expect(goody).toHaveAttribute("aria-label", /very worried/);
  await expect(page.getByText("This sounds serious. Please get help now.")).toBeVisible();
});

test("the doctor can manage products and message an admin, who sees it", async ({ page }) => {
  await switchUser(page, DEMO.doctor);
  await page.goto("/staff/inventory");
  await expect(page).toHaveURL(/\/staff\/inventory$/);
  await page.goto("/staff/prescriptions");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  await page.goto("/team");
  await page.getByRole("link", { name: /Lee Hartwell/ }).click();
  const note = `Please stock more knee braces (${Date.now()})`;
  await page.getByLabel("Message Lee Hartwell").fill(note);
  await page.keyboard.press("Enter");
  await expect(page.getByText(note)).toBeVisible();

  await switchUser(page, DEMO.owner);
  await page.goto("/team");
  await page.getByRole("link", { name: /Priya Raman/ }).click();
  await expect(page.getByText(note)).toBeVisible();
});
