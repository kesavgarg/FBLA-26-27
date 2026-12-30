/**
 * Restock forecast for the owner. PURE functions.
 *
 * The idea in one line: average daily sales tell us how many days the shelf
 * will last, and how many units to order to cover the days ahead.
 *
 * This is a simple average, not a prediction of trends or seasons, so the
 * page shows the numbers behind each suggestion and the owner decides.
 */
import { addDays, daysInRange, storeDay, type AnalyticsOrder, type DateRange } from "./analytics";

/** Days we assume a supplier needs to deliver. */
export const LEAD_DAYS = 5;

export const COVER_OPTIONS = [14, 30, 60] as const;
export type CoverDays = (typeof COVER_OPTIONS)[number];

export type RestockUrgency = "out" | "order_now" | "low" | "ok";

export type RestockRow = {
  productId: string;
  name: string;
  quantity: number;
  unitsSold: number;
  perDay: number;
  /** Whole days until the shelf is empty; null when nothing sold (no basis to guess). */
  daysLeft: number | null;
  runsOutOn: string | null;
  suggestedOrder: number;
  urgency: RestockUrgency;
};

type StockItem = { id: string; name: string; quantity: number; lowStockThreshold: number; isActive: boolean };

const URGENCY_ORDER: Record<RestockUrgency, number> = { out: 0, order_now: 1, low: 2, ok: 3 };

/** Read the ?cover= choice from the URL; anything unexpected becomes 30 days. */
export function parseCoverDays(value: string | string[] | undefined): CoverDays {
  const number = Number(Array.isArray(value) ? value[0] : value);
  return COVER_OPTIONS.find((option) => option === number) ?? 30;
}

/** Build one row per active product, most urgent first. */
export function forecastRestock(
  stock: readonly StockItem[],
  orders: readonly AnalyticsOrder[],
  range: DateRange,
  today: string,
  coverDays: number,
): RestockRow[] {
  // 1. Count units sold per product in the date range (cancelled orders don't count).
  const sold = new Map<string, number>();
  for (const order of orders) {
    const day = storeDay(order.createdAt);
    if (order.status === "cancelled" || day < range.from || day > range.to) continue;
    for (const item of order.items) sold.set(item.productId, (sold.get(item.productId) ?? 0) + item.quantity);
  }
  const days = daysInRange(range).length;

  // 2. Turn each product's sales into days left and a suggested order.
  const rows = stock
    .filter((item) => item.isActive)
    .map((item): RestockRow => {
      const unitsSold = sold.get(item.id) ?? 0;
      const perDay = unitsSold / days;
      const daysLeft = unitsSold === 0 ? null : Math.floor(item.quantity / perDay);

      let urgency: RestockUrgency = "ok";
      if (item.quantity <= 0) urgency = "out";
      else if (daysLeft !== null && daysLeft <= LEAD_DAYS) urgency = "order_now";
      else if (item.quantity <= item.lowStockThreshold) urgency = "low";

      // Cover the delivery wait plus the chosen days, and at least get back
      // above the low-stock level. Healthy items need nothing yet.
      const target = Math.max(Math.ceil(perDay * (coverDays + LEAD_DAYS)), item.lowStockThreshold + 1);
      return {
        productId: item.id,
        name: item.name,
        quantity: item.quantity,
        unitsSold,
        perDay,
        daysLeft,
        runsOutOn: daysLeft === null ? null : addDays(today, daysLeft),
        suggestedOrder: urgency === "ok" ? 0 : Math.max(0, target - item.quantity),
        urgency,
      };
    });

  return rows.sort(
    (a, b) =>
      URGENCY_ORDER[a.urgency] - URGENCY_ORDER[b.urgency] ||
      (a.daysLeft ?? Infinity) - (b.daysLeft ?? Infinity) ||
      a.name.localeCompare(b.name),
  );
}
