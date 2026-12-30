import { describe, expect, it } from "vitest";
import { planWithinBudget, type BudgetLine } from "@/lib/domain/budget";
import { calculateOrderTotals } from "@/lib/domain/pricing";

const TAX = 700;
const RATES = { taxRateBps: TAX, deliveryFeeCents: 599, freeDeliveryThresholdCents: 3500 };
const line = (productId: string, unitPriceCents: number, quantity: number, requiresRx = false): BudgetLine => ({
  productId, name: productId, unitPriceCents, quantity, requiresRx,
});

/** Slow but obviously correct: try every combination of quantities. */
function bruteForce(lines: BudgetLine[], limit: number): number {
  let best = -1;
  const visit = (index: number, kept: BudgetLine[]) => {
    if (index === lines.length) {
      const total = calculateOrderTotals(
        kept.filter((l) => l.quantity > 0).map((l) => ({ unitPriceCents: l.unitPriceCents, quantity: l.quantity, taxable: !l.requiresRx })),
        "pickup", RATES,
      ).totalCents;
      if (total <= limit) best = Math.max(best, total);
      return;
    }
    const current = lines[index];
    for (let q = current.requiresRx ? current.quantity : 0; q <= current.quantity; q++) visit(index + 1, [...kept, { ...current, quantity: q }]);
  };
  visit(0, []);
  return best;
}

describe("planWithinBudget", () => {
  it("removes the least it can", () => {
    // $10 + $6 + $5 with a $12 limit (no tax): keeping $6 + $5 beats keeping $10.
    const plan = planWithinBudget([line("a", 1000, 1), line("b", 600, 1), line("c", 500, 1)], 1200, 0);
    expect(plan).toEqual({ changes: [{ productId: "a", name: "a", from: 1, to: 0 }], totalCents: 1100 });
  });

  it("changes nothing when the cart already fits", () => {
    expect(planWithinBudget([line("a", 500, 2)], 5000, TAX)?.changes).toEqual([]);
  });

  it("never removes a prescription", () => {
    const plan = planWithinBudget([line("rx", 2000, 1, true), line("a", 900, 3)], 3000, TAX)!;
    expect(plan.changes.map((c) => c.productId)).toEqual(["a"]);
    expect(plan.totalCents).toBeLessThanOrEqual(3000);
  });

  it("has no plan when prescriptions alone are over the limit", () => {
    expect(planWithinBudget([line("rx", 2000, 1, true), line("a", 100, 1)], 1500, TAX)).toBeNull();
  });

  it("empties the cart if nothing fits", () => {
    expect(planWithinBudget([line("a", 900, 1)], 500, TAX)?.changes).toEqual([{ productId: "a", name: "a", from: 1, to: 0 }]);
  });

  it("matches a try-everything search, and the pricing module, on many carts", () => {
    let seed = 7;
    const random = (max: number) => (seed = (seed * 1103515245 + 12345) % 2147483648) % max;
    for (let run = 0; run < 150; run++) {
      const lines = Array.from({ length: 1 + random(4) }, (_, i) => line(`p${i}`, 99 + random(2400), 1 + random(3), random(5) === 0));
      const limit = 300 + random(7000);
      const plan = planWithinBudget(lines, limit, TAX);
      expect(plan?.totalCents ?? -1).toBe(bruteForce(lines, limit));
      if (!plan) continue;
      const to = new Map(plan.changes.map((c) => [c.productId, c.to]));
      const kept = lines.map((l) => ({ ...l, quantity: to.get(l.productId) ?? l.quantity })).filter((l) => l.quantity > 0);
      const total = calculateOrderTotals(kept.map((l) => ({ unitPriceCents: l.unitPriceCents, quantity: l.quantity, taxable: !l.requiresRx })), "pickup", RATES);
      expect(total.totalCents).toBe(plan.totalCents); // the quantities really add up to the promised total
    }
  });

  it("stays fast for the largest realistic cart", () => {
    const lines = Array.from({ length: 40 }, (_, i) => line(`p${i}`, 501 + i * 37, 10));
    const start = performance.now();
    planWithinBudget(lines, 100_000, TAX);
    expect(performance.now() - start).toBeLessThan(1000);
  });
});
