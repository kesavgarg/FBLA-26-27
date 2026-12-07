import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";
import { DEMO, demoPassword, resetDemo, signInWithPassword } from "./helpers";

/**
 * Back-office tools for the doctor and admins: edit what the shop shows,
 * change pickup availability, and change an open order (quantities,
 * removing and adding items, moving the pickup time).
 * The rules are checked straight against the database first, then the
 * screens are used the way the doctor would use them.
 */
const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

async function client(email: string): Promise<SupabaseClient> {
  const c = createClient(url, anonKey, { auth: { persistSession: false } });
  const { error } = await c.auth.signInWithPassword({
    email,
    password: demoPassword(email),
  });
  expect(error).toBeNull();
  return c;
}

async function productId(c: SupabaseClient, slug: string): Promise<string> {
  const { data } = await c
    .from("products")
    .select("id")
    .eq("slug", slug)
    .single();
  return data!.id;
}

async function stockOf(c: SupabaseClient, slug: string): Promise<number> {
  const { data } = await c
    .from("products")
    .select("inventory(quantity)")
    .eq("slug", slug)
    .single();
  return (data as unknown as { inventory: { quantity: number } }).inventory
    .quantity;
}

/** Margaret places a pickup order for 1 vitamin D3 and 1 saline spray. */
async function placeOrder(): Promise<{
  id: string;
  number: string;
  slot: string;
}> {
  const m = await client(DEMO.margaret);
  await m.rpc("ensure_pickup_slots", { p_days: 7 });
  const { data: slots } = await m
    .from("pickup_slots")
    .select("id, capacity, booked_count")
    .gte("starts_at", new Date(Date.now() + 2 * 3600_000).toISOString())
    .order("starts_at")
    .limit(20);
  const slot = slots!.find((s) => s.booked_count < s.capacity)!.id;
  for (const slug of ["select-vitamin-d3", "saline-nasal-spray"]) {
    const { error } = await m.rpc("set_cart_quantity", {
      p_product: await productId(m, slug),
      p_quantity: 1,
    });
    expect(error).toBeNull();
  }
  const { data, error } = await m.rpc("place_order", {
    p_fulfillment: "pickup",
    p_idempotency_key: crypto.randomUUID(),
    p_slot: slot,
  });
  expect(error).toBeNull();
  const placed = data as { order_id: string; order_number: string };
  return { id: placed.order_id, number: placed.order_number, slot };
}

async function switchUser(page: Page, email: string) {
  await page.context().clearCookies();
  await signInWithPassword(page, email);
}

test.describe.configure({ mode: "serial" });
test.beforeAll(resetDemo);

test("customers can't use any of the back-office tools", async () => {
  const daniel = await client(DEMO.daniel);
  const pid = await productId(daniel, "select-vitamin-d3");
  const calls = [
    daniel.rpc("staff_edit_product", {
      p_product: pid,
      p_name: "Hacked",
      p_name_es: "",
      p_description: "Hacked product",
      p_description_es: "",
      p_category: "vitamins",
    }),
    daniel.rpc("staff_set_day_open", { p_day: "2030-01-01", p_open: false }),
    daniel.rpc("staff_add_order_item", {
      p_order: crypto.randomUUID(),
      p_product: pid,
      p_quantity: 1,
    }),
  ];
  for (const { error } of await Promise.all(calls))
    expect(error?.message).toBe("NOT_ALLOWED");
});

test("changing an order keeps totals, stock and the customer in step", async () => {
  const order = await placeOrder();
  const doctor = await client(DEMO.doctor);
  const vitd = await productId(doctor, "select-vitamin-d3");
  const before = await stockOf(doctor, "select-vitamin-d3");

  // 1 → 3 vitamin D3 takes 2 more from stock
  expect(
    (
      await doctor.rpc("staff_set_order_item_quantity", {
        p_order: order.id,
        p_product: vitd,
        p_quantity: 3,
      })
    ).error,
  ).toBeNull();
  expect(await stockOf(doctor, "select-vitamin-d3")).toBe(before - 2);

  // add bandages, then remove the saline spray
  expect(
    (
      await doctor.rpc("staff_add_order_item", {
        p_order: order.id,
        p_product: await productId(doctor, "select-bandages-assorted"),
        p_quantity: 2,
      })
    ).error,
  ).toBeNull();
  expect(
    (
      await doctor.rpc("staff_set_order_item_quantity", {
        p_order: order.id,
        p_product: await productId(doctor, "saline-nasal-spray"),
        p_quantity: 0,
      })
    ).error,
  ).toBeNull();

  const { data: o } = await doctor
    .from("orders")
    .select(
      "subtotal_cents, tax_cents, delivery_fee_cents, total_cents, order_items(quantity, unit_price_cents)",
    )
    .eq("id", order.id)
    .single();
  const subtotal = o!.order_items.reduce(
    (sum, i) => sum + i.quantity * i.unit_price_cents,
    0,
  );
  expect(o!.subtotal_cents).toBe(subtotal);
  expect(o!.total_cents).toBe(
    o!.subtotal_cents + o!.tax_cents + o!.delivery_fee_cents,
  );
  expect(o!.order_items).toHaveLength(2);

  // the rules still hold
  const aspirin = await productId(doctor, "select-aspirin-81");
  expect(
    (
      await doctor.rpc("staff_add_order_item", {
        p_order: order.id,
        p_product: aspirin,
        p_quantity: 1,
      })
    ).error?.message,
  ).toMatch(/^ALLERGY_BLOCK/);
  expect(
    (
      await doctor.rpc("staff_set_order_item_quantity", {
        p_order: order.id,
        p_product: vitd,
        p_quantity: 9999,
      })
    ).error?.message,
  ).toBe("LINE_QUANTITY_RANGE");

  // Margaret is told about each change
  const m = await client(DEMO.margaret);
  const { data: messages } = await m
    .from("messages")
    .select("body")
    .eq("order_id", order.id);
  expect(messages!.map((x) => x.body).join(" ")).toMatch(
    /changed Goodson Select Vitamin D3/,
  );
  expect(messages!.some((x) => /removed/.test(x.body))).toBe(true);

  // a time can't be set below what's already booked
  const { data: slot } = await doctor
    .from("pickup_slots")
    .select("booked_count")
    .eq("id", order.slot)
    .single();
  expect(
    (
      await doctor.rpc("staff_set_slot_capacity", {
        p_slot: order.slot,
        p_capacity: slot!.booked_count - 1,
      })
    ).error?.message,
  ).toMatch(/^CAPACITY_(BELOW_BOOKED|RANGE)/);
});

test("the doctor edits a product's details and the shop shows them", async ({
  page,
}) => {
  await switchUser(page, DEMO.doctor);
  await page.goto("/staff/inventory");
  const row = page
    .getByRole("listitem")
    .filter({
      has: page.getByRole("link", {
        name: "StrideEase Rollator Walker with Seat",
        exact: true,
      }),
    });
  await row.getByText("Edit details").click();
  await row
    .getByLabel("Name (English)")
    .fill("StrideEase Rollator Walker, Navy");
  await row.getByLabel("Feature on the home page").check();
  await row.getByRole("button", { name: "Save details" }).click();
  await expect(
    page.getByText(/Saved “StrideEase Rollator Walker, Navy”/),
  ).toBeVisible();
  await expect(
    page.getByRole("link", {
      name: "StrideEase Rollator Walker, Navy",
      exact: true,
    }),
  ).toBeVisible();

  await page.goto("/shop?category=home_medical");
  await expect(
    page.getByText("StrideEase Rollator Walker, Navy"),
  ).toBeVisible();
});

test("the doctor closes a single pickup time", async ({ page }) => {
  await switchUser(page, DEMO.doctor);
  await page.goto("/staff/pickup");
  await expect(
    page.getByRole("heading", { name: "Pickup times", level: 1 }),
  ).toBeVisible();
  const close = page.getByRole("button", { name: /^Close \d/ }).first();
  const label = (await close.getAttribute("aria-label"))!.replace("Close ", "");
  await close.click();
  await expect(
    page.getByLabel(`Orders allowed at ${label}`).first(),
  ).toHaveValue("0");
  await expect(page.getByText("Closed", { exact: true }).first()).toBeVisible();
});

test("the doctor changes an order on screen and moves the pickup", async ({
  page,
}) => {
  const order = await placeOrder();
  await switchUser(page, DEMO.doctor);
  await page.goto(`/staff/orders/${order.id}`);
  await expect(page.getByRole("heading", { name: order.number })).toBeVisible();

  const total = page.getByText("Total (simulated payment)").locator("..");
  const before = await total.textContent();
  const vitD = page
    .locator("form")
    .filter({ has: page.getByLabel(/^Quantity of Goodson Select Vitamin D3/) });
  await vitD.getByLabel(/^Quantity of/).fill("2");
  await vitD.getByRole("button", { name: "Update" }).click();
  await expect(
    page.getByText("Updated. The customer was told and the total updated."),
  ).toBeVisible();
  await expect(total).not.toHaveText(before!);

  const honey = await page
    .getByLabel("Add a product")
    .locator("option", { hasText: "Honey" })
    .first()
    .getAttribute("value");
  await page.getByLabel("Add a product").selectOption(honey!);
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(
    page.getByText("Added. The customer was told and the total updated."),
  ).toBeVisible();

  const select = page.getByLabel("Pickup time");
  const options = await select.locator("option:not([disabled])").all();
  const next =
    options.length > 1 ? await options[1].getAttribute("value") : null;
  if (next) {
    await select.selectOption(next);
    await page.getByRole("button", { name: "Move pickup" }).click();
    await expect(
      page.getByText("Pickup moved. The customer was told."),
    ).toBeVisible();
  }
});
