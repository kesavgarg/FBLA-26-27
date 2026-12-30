import { describe, expect, it } from "vitest";
import type { AnalyticsOrder } from "@/lib/domain/analytics";
import { forecastRestock, parseCoverDays } from "@/lib/domain/restock";

const range = { from: "2026-12-01", to: "2026-12-10" }; // 10 days
const today = "2026-12-10";
const item = (id: string, quantity: number, isActive = true) => ({ id, name: id, quantity, lowStockThreshold: 5, isActive });
const order = (productId: string, quantity: number, day = "2026-12-05", status = "completed"): AnalyticsOrder => ({
  createdAt: `${day}T17:00:00Z`, totalCents: 0, status, fulfillment: "pickup",
  items: [{ productId, name: productId, category: "vitamins", quantity, unitPriceCents: 100 }],
});

describe("forecastRestock", () => {
  it("works out days left, the run-out date and how many to order", () => {
    // 20 sold in 10 days = 2 a day; 8 left lasts 4 days; cover 30 + 5 days = 70, minus 8 = 62.
    const [row] = forecastRestock([item("a", 8)], [order("a", 20)], range, today, 30);
    expect(row).toMatchObject({ perDay: 2, daysLeft: 4, runsOutOn: "2026-12-14", suggestedOrder: 62, urgency: "order_now" });
  });
  it("does not invent a date for something that never sold", () => {
    const [row] = forecastRestock([item("a", 50)], [], range, today, 30);
    expect(row).toMatchObject({ daysLeft: null, runsOutOn: null, suggestedOrder: 0, urgency: "ok" });
  });
  it("brings unsold but low items back above their low-stock level", () => {
    expect(forecastRestock([item("a", 3)], [], range, today, 30)[0]).toMatchObject({ urgency: "low", suggestedOrder: 3 });
  });
  it("ignores cancelled orders and orders outside the dates", () => {
    const orders = [order("a", 9, "2026-12-05", "cancelled"), order("a", 9, "2026-11-20")];
    expect(forecastRestock([item("a", 50)], orders, range, today, 30)[0].unitsSold).toBe(0);
  });
  it("lists the most urgent first and hides inactive products", () => {
    const rows = forecastRestock([item("fine", 90), item("low", 4), item("out", 0), item("fast", 8), item("retired", 0, false)], [order("fast", 20)], range, today, 30);
    expect(rows.map((r) => r.name)).toEqual(["out", "fast", "low", "fine"]);
  });
});

describe("parseCoverDays", () => {
  it("accepts only the offered choices", () => {
    expect(parseCoverDays("60")).toBe(60);
    for (const bad of [undefined, "7", "abc", "-1"]) expect(parseCoverDays(bad)).toBe(30);
  });
});
