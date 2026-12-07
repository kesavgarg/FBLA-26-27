"use server";

/**
 * Pharmacy staff actions. Each one: requireRole(staff/owner) → validate →
 * database function (re-checks the role, applies the rule, writes the
 * audit log) → refresh the affected pages.
 */
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth/session";
import { CATEGORIES } from "@/lib/domain/catalog";
import { ORDER_STATUSES } from "@/lib/domain/orders";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { field, type ActionResult } from "./result";

const STAFF = ["staff", "doctor", "owner"] as const;

const MESSAGES: Record<string, string> = {
  NOT_ALLOWED: "Only pharmacy staff can do this.",
  BAD_TRANSITION: "That status change isn’t allowed from the current status.",
  REASON_REQUIRED: "Give a reason (at least 3 characters).",
  ORDER_NOT_FOUND: "Order not found.",
  RX_INACTIVE:
    "This prescription is no longer active, so the refill can’t be verified.",
  RX_EXPIRED: "This prescription has expired, so the refill can’t be verified.",
  RX_NO_REFILLS: "No refills remain on this prescription.",
  QUANTITY_RANGE: "Stock must be a whole number from 0 to 9,999.",
  PRICE_RANGE: "Price must be between $0.00 and $1,000.00.",
  NAME_REQUIRED: "Enter a product name.",
  NO_NEW_RX_PRODUCTS: "Prescription items can’t be added here.",
  MESSAGE_REQUIRED: "Write a message first.",
  DESCRIPTION_REQUIRED: "Describe the product (at least 5 characters).",
  RX_CATEGORY_LOCKED:
    "Prescription items stay in the Prescription category, and other items can’t be moved into it.",
  CAPACITY_RANGE: "A pickup time can take 0 to 20 orders.",
  CAPACITY_BELOW_BOOKED:
    "That’s fewer than the orders already booked for this time.",
  LINE_QUANTITY_RANGE: "Quantity must be from 1 to 20.",
  ORDER_LOCKED:
    "This order can only be changed while it’s received or being prepared.",
  ITEM_NOT_FOUND: "That item isn’t on this order.",
  LAST_ITEM: "That’s the only item left. Cancel the order instead.",
  NOT_ENOUGH_STOCK: "Not enough in stock for that.",
  RX_ITEM_NOT_ADDABLE:
    "Prescription items can only be added through checkout with a prescription.",
  PRODUCT_UNAVAILABLE: "That product is hidden from the shop right now.",
  ALREADY_ON_ORDER:
    "That product is already on the order. Change its quantity instead.",
  ALLERGY_BLOCK:
    "The customer lists an allergy to an ingredient in that product.",
  NOT_PICKUP: "Only pickup orders have a pickup time.",
  SLOT_UNAVAILABLE: "That pickup time is no longer available.",
  SLOT_FULL: "That pickup time is full.",
  NOT_FOUND: "Not found. Refresh and try again.",
};

function dbMessage(message: string): string {
  const [code, detail] = message.split(":");
  if (code === "NOT_ENOUGH_STOCK" && detail) {
    const [name, left] = detail.split("|");
    return `Only ${left} of ${name} in stock.`;
  }
  if (code === "CAPACITY_BELOW_BOOKED" && detail)
    return `${detail} orders are already booked for this time, so it can’t go lower.`;
  return MESSAGES[code] ?? "Something went wrong. Please try again.";
}

/** Move an order to its next status, or cancel it with a reason. */
export async function setOrderStatusAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  await requireRole(STAFF);
  const orderId = field(formData, "orderId");
  const status = z.enum(ORDER_STATUSES).safeParse(field(formData, "status"));
  if (!status.success)
    return { status: "error", message: "Choose a valid status." };
  const reason = field(formData, "reason").trim();
  if (status.data === "cancelled" && reason.length < 3)
    return {
      status: "error",
      fieldErrors: { reason: MESSAGES.REASON_REQUIRED },
    };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("staff_set_order_status", {
    p_order: orderId,
    p_status: status.data,
    p_reason: reason || undefined,
  });
  if (error) return { status: "error", message: dbMessage(error.message) };
  revalidatePath("/staff");
  revalidatePath(`/staff/orders/${orderId}`);
  return {
    status: "success",
    message: "Status updated. The customer can see it now.",
  };
}

/** Send a message on an order (the customer sees it on their order page). */
export async function sendOrderMessageAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  await requireRole(STAFF);
  const orderId = field(formData, "orderId");
  const body = z
    .string()
    .trim()
    .min(1)
    .max(1000)
    .safeParse(field(formData, "body"));
  if (!body.success)
    return {
      status: "error",
      fieldErrors: { body: "Write a message of 1 to 1,000 characters." },
    };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("staff_message_order", {
    p_order: orderId,
    p_body: body.data,
  });
  if (error) return { status: "error", message: dbMessage(error.message) };
  revalidatePath(`/staff/orders/${orderId}`);
  return { status: "success", message: "Message sent." };
}

/** Move a refill to its next status, or reject it with a note. */
export async function setRefillStatusAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  await requireRole(STAFF);
  const refillId = field(formData, "refillId");
  const status = z
    .enum(["verified", "preparing", "ready", "completed", "rejected"])
    .safeParse(field(formData, "status"));
  if (!status.success)
    return { status: "error", message: "Choose a valid status." };
  const note = field(formData, "note").trim();
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("staff_set_refill_status", {
    p_refill: refillId,
    p_status: status.data,
    p_note: note || undefined,
  });
  if (error) return { status: "error", message: dbMessage(error.message) };
  revalidatePath("/staff/refills");
  return { status: "success", message: "Refill updated." };
}

/** Dollars typed by staff ("12.99" or "$12.99") → whole cents. */
const priceSchema = z
  .string()
  .trim()
  .transform((v) => v.replace(/[$,]/g, ""))
  .pipe(z.string().regex(/^\d{1,4}(\.\d{1,2})?$/, "PRICE_RANGE"))
  .transform((v) => Math.round(Number(v) * 100))
  .refine((cents) => cents <= 100_000, "PRICE_RANGE");
const quantitySchema = z
  .string()
  .trim()
  .regex(/^\d{1,4}$/, "QUANTITY_RANGE")
  .transform(Number);

/** Change stock, price, low-stock level and availability of one product. */
export async function updateProductAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  await requireRole(STAFF);
  const parsed = z
    .object({
      quantity: quantitySchema,
      price: priceSchema,
      threshold: quantitySchema,
    })
    .safeParse({
      quantity: field(formData, "quantity"),
      price: field(formData, "price"),
      threshold: field(formData, "threshold") || "5",
    });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues)
      fieldErrors[String(issue.path[0])] ??=
        MESSAGES[issue.message] ?? "Check this value.";
    return { status: "error", fieldErrors };
  }
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("staff_update_product", {
    p_product: field(formData, "productId"),
    p_quantity: parsed.data.quantity,
    p_price_cents: parsed.data.price,
    p_is_active: field(formData, "active") === "on",
    p_low_stock_threshold: parsed.data.threshold,
  });
  if (error) return { status: "error", message: dbMessage(error.message) };
  revalidatePath("/staff/inventory");
  revalidatePath("/shop", "layout");
  return { status: "success", message: "Saved." };
}

/** Add a new over-the-counter product. */
export async function addProductAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  await requireRole(STAFF);
  const parsed = z
    .object({
      name: z.string().trim().min(2, "NAME_REQUIRED").max(80, "NAME_REQUIRED"),
      nameEs: z.string().trim().max(80),
      description: z
        .string()
        .trim()
        .min(5, "Describe the product (at least 5 characters).")
        .max(600),
      descriptionEs: z.string().trim().max(600),
      category: z
        .enum(CATEGORIES)
        .refine((c) => c !== "prescription", "NO_NEW_RX_PRODUCTS"),
      price: priceSchema,
      quantity: quantitySchema,
      ingredient: z.string().trim().max(60),
    })
    .safeParse({
      name: field(formData, "name"),
      nameEs: field(formData, "nameEs"),
      description: field(formData, "description"),
      descriptionEs: field(formData, "descriptionEs"),
      category: field(formData, "category"),
      price: field(formData, "price"),
      quantity: field(formData, "quantity"),
      ingredient: field(formData, "ingredient"),
    });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues)
      fieldErrors[String(issue.path[0])] ??=
        MESSAGES[issue.message] ?? issue.message;
    return { status: "error", fieldErrors };
  }
  const p = parsed.data;
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("staff_add_product", {
    p_name: p.name,
    p_name_es: p.nameEs,
    p_description: p.description,
    p_description_es: p.descriptionEs,
    p_category: p.category,
    p_price_cents: p.price,
    p_quantity: p.quantity,
    p_active_ingredient: p.ingredient || undefined,
  });
  if (error) return { status: "error", message: dbMessage(error.message) };
  revalidatePath("/staff/inventory");
  revalidatePath("/shop", "layout");
  return {
    status: "success",
    message: `Added “${p.name}”. It’s now in the shop.`,
  };
}

/** Change a product's names, descriptions, category, ingredient and featured flag. */
export async function editProductAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  await requireRole(STAFF);
  const parsed = z
    .object({
      name: z.string().trim().min(2, "NAME_REQUIRED").max(80, "NAME_REQUIRED"),
      nameEs: z.string().trim().max(80),
      description: z
        .string()
        .trim()
        .min(5, "DESCRIPTION_REQUIRED")
        .max(600, "DESCRIPTION_REQUIRED"),
      descriptionEs: z.string().trim().max(600),
      category: z.enum(CATEGORIES),
      ingredient: z.string().trim().max(60),
    })
    .safeParse({
      name: field(formData, "name"),
      nameEs: field(formData, "nameEs"),
      description: field(formData, "description"),
      descriptionEs: field(formData, "descriptionEs"),
      category: field(formData, "category"),
      ingredient: field(formData, "ingredient"),
    });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues)
      fieldErrors[String(issue.path[0])] ??=
        MESSAGES[issue.message] ?? "Check this value.";
    return { status: "error", fieldErrors };
  }
  const p = parsed.data;
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("staff_edit_product", {
    p_product: field(formData, "productId"),
    p_name: p.name,
    p_name_es: p.nameEs,
    p_description: p.description,
    p_description_es: p.descriptionEs,
    p_category: p.category,
    p_active_ingredient: p.ingredient || undefined,
    p_is_featured: field(formData, "featured") === "on",
  });
  if (error) return { status: "error", message: dbMessage(error.message) };
  revalidatePath("/staff/inventory");
  revalidatePath("/shop", "layout");
  revalidatePath("/");
  return {
    status: "success",
    message: `Saved “${p.name}”. The shop shows the change now.`,
  };
}

/** Set how many orders one pickup time can take (0 closes it). */
export async function setSlotCapacityAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  await requireRole(STAFF);
  const capacity = z
    .string()
    .trim()
    .regex(/^\d{1,2}$/)
    .transform(Number)
    .safeParse(field(formData, "capacity"));
  if (!capacity.success)
    return { status: "error", message: MESSAGES.CAPACITY_RANGE };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("staff_set_slot_capacity", {
    p_slot: field(formData, "slotId"),
    p_capacity: capacity.data,
  });
  if (error) return { status: "error", message: dbMessage(error.message) };
  revalidatePath("/staff/pickup");
  revalidatePath("/checkout");
  return {
    status: "success",
    message: capacity.data === 0 ? "Closed." : "Saved.",
  };
}

/** Open or close every pickup time on one day. */
export async function setDayOpenAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  await requireRole(STAFF);
  const day = z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .safeParse(field(formData, "day"));
  if (!day.success) return { status: "error", message: "Choose a day." };
  const open = field(formData, "open") === "true";
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("staff_set_day_open", {
    p_day: day.data,
    p_open: open,
  });
  if (error) return { status: "error", message: dbMessage(error.message) };
  revalidatePath("/staff/pickup");
  revalidatePath("/checkout");
  return {
    status: "success",
    message: open
      ? `Opened ${data} pickup times.`
      : `Closed ${data} pickup times. Orders already booked are kept.`,
  };
}

/** Change how many of one item are on an open order (0 removes it). */
export async function setOrderItemQuantityAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  await requireRole(STAFF);
  const orderId = field(formData, "orderId");
  const remove = field(formData, "remove") === "true";
  const quantity = remove
    ? { success: true as const, data: 0 }
    : z
        .string()
        .trim()
        .regex(/^\d{1,2}$/)
        .transform(Number)
        .refine((n) => n >= 1 && n <= 20)
        .safeParse(field(formData, "quantity"));
  if (!quantity.success)
    return { status: "error", message: MESSAGES.LINE_QUANTITY_RANGE };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("staff_set_order_item_quantity", {
    p_order: orderId,
    p_product: field(formData, "productId"),
    p_quantity: quantity.data,
  });
  if (error) return { status: "error", message: dbMessage(error.message) };
  revalidatePath(`/staff/orders/${orderId}`);
  revalidatePath("/staff");
  return {
    status: "success",
    message: remove
      ? "Removed. The customer was told and the total updated."
      : "Updated. The customer was told and the total updated.",
  };
}

/** Add an over-the-counter product to an open order. */
export async function addOrderItemAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  await requireRole(STAFF);
  const orderId = field(formData, "orderId");
  const productId = field(formData, "productId");
  if (!productId)
    return { status: "error", fieldErrors: { productId: "Choose a product." } };
  const quantity = z
    .string()
    .trim()
    .regex(/^\d{1,2}$/)
    .transform(Number)
    .refine((n) => n >= 1 && n <= 20)
    .safeParse(field(formData, "quantity") || "1");
  if (!quantity.success)
    return {
      status: "error",
      fieldErrors: { quantity: MESSAGES.LINE_QUANTITY_RANGE },
    };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("staff_add_order_item", {
    p_order: orderId,
    p_product: productId,
    p_quantity: quantity.data,
  });
  if (error) return { status: "error", message: dbMessage(error.message) };
  revalidatePath(`/staff/orders/${orderId}`);
  revalidatePath("/staff");
  return {
    status: "success",
    message: "Added. The customer was told and the total updated.",
  };
}

/** Move a pickup order to another time. */
export async function reschedulePickupAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  await requireRole(STAFF);
  const orderId = field(formData, "orderId");
  const slotId = field(formData, "slotId");
  if (!slotId) return { status: "error", message: "Choose a new pickup time." };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("staff_reschedule_pickup", {
    p_order: orderId,
    p_slot: slotId,
  });
  if (error) return { status: "error", message: dbMessage(error.message) };
  revalidatePath(`/staff/orders/${orderId}`);
  revalidatePath("/staff");
  revalidatePath("/staff/pickup");
  return { status: "success", message: "Pickup moved. The customer was told." };
}
