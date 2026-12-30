/**
 * Customer budget limit (the FBLA topic names "customer budget
 * constraints"). A customer may set a spending limit; the cart warns as they
 * approach it and checkout is blocked above it until they remove items or
 * raise the limit. PURE functions.
 */
import { calculateTax } from "./pricing";

export type BudgetCheck =
  | { status: "no_limit" }
  | { status: "within"; remainingCents: number; percentUsed: number }
  | { status: "over"; overByCents: number; percentUsed: number };

export function checkBudget(totalCents: number, limitCents: number | null | undefined): BudgetCheck {
  if (limitCents === null || limitCents === undefined || limitCents <= 0) return { status: "no_limit" };
  const percentUsed = Math.round((totalCents / limitCents) * 100);
  if (totalCents > limitCents) return { status: "over", overByCents: totalCents - limitCents, percentUsed };
  return { status: "within", remainingCents: limitCents - totalCents, percentUsed };
}

export type BudgetLine = { productId: string; name: string; unitPriceCents: number; quantity: number; requiresRx: boolean };
export type BudgetChange = { productId: string; name: string; from: number; to: number };
export type BudgetPlan = { changes: BudgetChange[]; totalCents: number };

/** The largest taxable subtotal whose price plus tax fits in `cents`. */
function largestSubtotalWithin(cents: number, taxRateBps: number): number {
  let subtotal = cents;
  while (subtotal > 0 && subtotal + calculateTax(subtotal, taxRateBps) > cents) subtotal -= 1;
  return subtotal;
}

/**
 * Find the quantities that fit the spending limit while keeping as much of
 * the cart as possible (measured in dollars).
 *
 * Two safety rules: prescription items are never removed, and quantities are
 * only ever lowered. If the prescriptions alone go over the limit, there is
 * no safe plan and the answer is null.
 *
 * How it works (a "knapsack" solved with dynamic programming): we list every
 * subtotal we could reach by adding units one at a time, remembering which
 * unit reached it first. The largest reachable subtotal under the limit is
 * the best cart, and walking back through the notes tells us what is in it.
 * Trying every combination instead would take far too long for a big cart.
 */
export function planWithinBudget(lines: readonly BudgetLine[], limitCents: number, taxRateBps: number): BudgetPlan | null {
  const rxCents = lines.filter((line) => line.requiresRx).reduce((sum, line) => sum + line.unitPriceCents * line.quantity, 0);
  if (rxCents > limitCents) return null;

  const capacity = largestSubtotalWithin(limitCents - rxCents, taxRateBps);
  const units = lines.flatMap((line, index) => (line.requiresRx ? [] : Array.from({ length: line.quantity }, () => index)));

  const UNREACHED = -1;
  const lastUnit = new Int32Array(capacity + 1).fill(UNREACHED); // which unit first reached each subtotal
  const reached = new Uint8Array(capacity + 1);
  reached[0] = 1;
  units.forEach((lineIndex, unit) => {
    const price = lines[lineIndex].unitPriceCents;
    // Count down so this unit is not used twice for the same subtotal.
    for (let subtotal = capacity; subtotal >= price; subtotal--) {
      if (!reached[subtotal] && reached[subtotal - price]) {
        reached[subtotal] = 1;
        lastUnit[subtotal] = unit;
      }
    }
  });

  const best = reached.lastIndexOf(1);
  const keep = lines.map((line) => (line.requiresRx ? line.quantity : 0));
  for (let subtotal = best; subtotal > 0; ) {
    const lineIndex = units[lastUnit[subtotal]];
    keep[lineIndex] += 1;
    subtotal -= lines[lineIndex].unitPriceCents;
  }

  return {
    changes: lines.flatMap((line, index) =>
      keep[index] === line.quantity ? [] : [{ productId: line.productId, name: line.name, from: line.quantity, to: keep[index] }],
    ),
    totalCents: rxCents + best + calculateTax(best, taxRateBps),
  };
}
