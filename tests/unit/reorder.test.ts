import { describe, expect, it } from "vitest";
import { planReorder } from "@/lib/domain/reorder";

const catalog = [
  { id: "a", stock: 20, requiresRx: false },
  { id: "few", stock: 2, requiresRx: false },
  { id: "none", stock: 0, requiresRx: false },
  { id: "rx", stock: 20, requiresRx: true },
];
const past = (productId: string, quantity = 1) => ({ productId, name: productId, quantity });

describe("planReorder", () => {
  it("adds past items on top of what's in the cart", () => {
    expect(planReorder([past("a", 2)], catalog, new Map([["a", 1]]), 10).add).toEqual([{ productId: "a", name: "a", newQuantity: 3 }]);
  });
  it("adds only what's in stock and says so", () => {
    const plan = planReorder([past("few", 5)], catalog, new Map(), 10);
    expect(plan.add[0].newQuantity).toBe(2);
    expect(plan.reduced).toEqual(["few"]);
  });
  it("respects the per-item limit", () => {
    expect(planReorder([past("a", 9)], catalog, new Map([["a", 6]]), 10).add[0].newQuantity).toBe(10);
  });
  it("explains every item it skips", () => {
    const plan = planReorder([past("none"), past("rx"), past("gone"), past("a")], catalog, new Map([["a", 10]]), 10);
    expect(plan.add).toEqual([]);
    expect(plan.skipped.map((s) => s.reason)).toEqual(["out_of_stock", "prescription", "unavailable", "cart_full"]);
  });
});
