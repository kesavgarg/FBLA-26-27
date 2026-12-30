/**
 * "Buy it again": turn a past order into cart changes. PURE function.
 *
 * Stock, prices and the catalog may have changed since the order, so every
 * item is checked against today's catalog. The database checks again
 * (including allergies) when each item is added.
 */
import type { CatalogItem } from "./catalog";
import { maxOrderableQuantity } from "./inventory";

export type PastItem = { productId: string; name: string; quantity: number };
export type SkipReason = "prescription" | "unavailable" | "out_of_stock" | "cart_full";

export type ReorderPlan = {
  /** The new TOTAL quantity for each product, counting what's already in the cart. */
  add: Array<{ productId: string; name: string; newQuantity: number }>;
  /** Items added with fewer units than last time. */
  reduced: string[];
  skipped: Array<{ name: string; reason: SkipReason }>;
};

export function planReorder(
  items: readonly PastItem[],
  catalog: ReadonlyArray<Pick<CatalogItem, "id" | "stock" | "requiresRx">>,
  cart: ReadonlyMap<string, number>,
  perLineLimit: number,
): ReorderPlan {
  const plan: ReorderPlan = { add: [], reduced: [], skipped: [] };

  for (const item of items) {
    const product = catalog.find((entry) => entry.id === item.productId);
    if (!product) {
      plan.skipped.push({ name: item.name, reason: "unavailable" });
      continue;
    }
    // Prescriptions go through Refills, where a pharmacist verifies them.
    if (product.requiresRx) {
      plan.skipped.push({ name: item.name, reason: "prescription" });
      continue;
    }
    const inCart = cart.get(item.productId) ?? 0;
    const room = maxOrderableQuantity(product.stock, perLineLimit, false) - inCart;
    if (room <= 0) {
      plan.skipped.push({ name: item.name, reason: product.stock <= 0 ? "out_of_stock" : "cart_full" });
      continue;
    }
    const adding = Math.min(item.quantity, room);
    if (adding < item.quantity) plan.reduced.push(item.name);
    plan.add.push({ productId: item.productId, name: item.name, newQuantity: inCart + adding });
  }
  return plan;
}
