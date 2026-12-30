"use server";

/**
 * Two cart shortcuts that change several lines at once: "Buy it again" and
 * "Fit my cart to my limit". The decisions are made by pure functions in
 * src/lib/domain; these actions load fresh data, apply the plan through
 * set_cart_quantity (which re-checks every rule), and report what happened.
 */
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth/session";
import { getBudgetLimit, getCart } from "@/lib/data/cart";
import { getCatalog, getStoreSettings } from "@/lib/data/catalog";
import { getMyOrder } from "@/lib/data/orders";
import { planWithinBudget } from "@/lib/domain/budget";
import { fillTemplate } from "@/lib/domain/db-errors";
import { planReorder } from "@/lib/domain/reorder";
import { getDictionary } from "@/lib/i18n/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { dbErrorMessage, field, type ActionResult } from "./result";

const SHOPPERS = ["customer", "staff", "doctor", "owner"] as const;

/** Put the items of a past order back in the cart, explaining anything left out. */
export async function buyAgainAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  await requireRole(SHOPPERS);
  const { t, locale } = await getDictionary();
  const orderId = z.uuid().safeParse(field(formData, "orderId"));
  if (!orderId.success) return { status: "error", message: t.errors.generic };

  const [order, catalog, cart, settings] = await Promise.all([
    getMyOrder(orderId.data, locale),
    getCatalog(locale),
    getCart(locale),
    getStoreSettings(),
  ]);
  if (!order) return { status: "error", message: t.dbErrors.ORDER_NOT_FOUND };
  if (!catalog.live) return { status: "error", message: t.errors.serviceDown };

  const plan = planReorder(order.items, catalog.products, new Map(cart.map((line) => [line.productId, line.quantity])), settings.maxLineQuantity);

  const supabase = await createSupabaseServerClient();
  const added: string[] = [];
  const notes = plan.skipped.map((item) => fillTemplate(t.orders.buyAgainSkipped[item.reason], [item.name]));
  for (const item of plan.add) {
    const { error } = await supabase.rpc("set_cart_quantity", { p_product: item.productId, p_quantity: item.newQuantity });
    if (error) {
      // For example an allergy added since the last order.
      notes.push(`${item.name}: ${dbErrorMessage(t, error)}`);
      continue;
    }
    added.push(item.name);
    if (plan.reduced.includes(item.name)) notes.push(fillTemplate(t.orders.buyAgainReduced, [item.name]));
  }

  if (added.length === 0) return { status: "error", message: [t.orders.buyAgainNone, ...notes].join(" ") };
  revalidatePath("/", "layout"); // header cart count
  return { status: "success", message: [fillTemplate(t.orders.buyAgainDone, [added.join(", ")]), ...notes].join(" ") };
}

/**
 * Lower quantities so the cart fits the spending limit. The plan is worked
 * out again here from the saved cart, so nothing sent by the browser decides
 * what gets removed.
 */
export async function fitCartToBudgetAction(): Promise<ActionResult> {
  const user = await requireRole(SHOPPERS);
  const { t, locale } = await getDictionary();
  const [cart, limit, settings] = await Promise.all([getCart(locale), getBudgetLimit(user.id), getStoreSettings()]);
  if (!limit) return { status: "error", message: t.errors.generic };

  const plan = planWithinBudget(cart.map((line) => ({ ...line, unitPriceCents: line.priceCents })), limit, settings.taxRateBps);
  if (!plan) return { status: "error", message: t.cart.fitRxOver };

  const supabase = await createSupabaseServerClient();
  let failed: { message?: string } | null = null;
  for (const change of plan.changes) {
    const { error } = await supabase.rpc("set_cart_quantity", { p_product: change.productId, p_quantity: change.to });
    failed ??= error;
  }
  revalidatePath("/", "layout");
  return failed ? { status: "error", message: dbErrorMessage(t, failed) } : { status: "success", message: t.cart.updated };
}
