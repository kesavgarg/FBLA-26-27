import { Download } from "lucide-react";
import Link from "next/link";
import { DateRangeFilter, parseRange } from "@/components/owner/date-range-filter";
import { PrintButton } from "@/components/owner/print-button";
import { Alert } from "@/components/ui/alert";
import { buttonClasses } from "@/components/ui/button";
import { Badge, Card } from "@/components/ui/card";
import { requireRole } from "@/lib/auth/session";
import { loadAnalyticsData } from "@/lib/data/analytics";
import { listInventory } from "@/lib/data/staff";
import { daysInRange } from "@/lib/domain/analytics";
import { storeToday } from "@/lib/domain/refills";
import { COVER_OPTIONS, forecastRestock, LEAD_DAYS, parseCoverDays, type RestockUrgency } from "@/lib/domain/restock";
import { cx } from "@/lib/utils";

export const metadata = { title: "Owner · Restock forecast" };

const URGENCY: Record<RestockUrgency, { label: string; tone: "danger" | "warning" | "success" }> = {
  out: { label: "Sold out", tone: "danger" },
  order_now: { label: "Order now", tone: "danger" },
  low: { label: "Low", tone: "warning" },
  ok: { label: "Enough", tone: "success" },
};

/**
 * Restock forecast: how long each product will last at the recent pace, and
 * how many to order. The rules are in src/lib/domain/restock.ts.
 */
export default async function RestockPage({ searchParams }: PageProps<"/owner/restock">) {
  await requireRole(["owner"], "/owner/restock");
  const params = await searchParams;
  const today = storeToday();
  const { range, error } = parseRange(params, today);
  const cover = parseCoverDays(params.cover);
  const [{ orders }, inventory] = await Promise.all([loadAnalyticsData(range, today), listInventory()]);
  const rows = forecastRestock(inventory, orders, range, today, cover);
  const needed = rows.filter((row) => row.suggestedOrder > 0);
  const query = (days: number) => new URLSearchParams({ from: range.from, to: range.to, cover: String(days) }).toString();

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[2rem] font-semibold tracking-tight">Restock forecast</h1>
          <p className="text-lg text-ink/80">
            {needed.length === 0 ? "Nothing needs ordering." : `${needed.length} of ${rows.length} products need ordering.`} Based on simulated sales from {range.from} to {range.to}.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 print:hidden">
          <a href={`/owner/restock/export?${query(cover)}`} className={buttonClasses("primary")} download>
            <Download className="size-4" aria-hidden="true" />
            Download order list
          </a>
          <PrintButton />
        </div>
      </div>

      <div className="print:hidden">
        <DateRangeFilter path="/owner/restock" range={range} today={today} extra={{ cover: String(cover) }} />
      </div>
      {error && <Alert tone="danger">{error} Showing the last 14 days instead.</Alert>}

      <div className="flex flex-wrap items-center gap-2 print:hidden" role="group" aria-label="Days of stock to order">
        <span className="mr-1 font-semibold">Order enough for</span>
        {COVER_OPTIONS.map((days) => (
          <Link
            key={days}
            href={`/owner/restock?${query(days)}`}
            aria-current={days === cover ? "true" : undefined}
            className={cx(
              "inline-flex min-h-11 items-center rounded-[var(--radius-pill)] border px-4 text-sm font-semibold",
              days === cover ? "border-ink bg-ink text-white" : "border-line-strong bg-canvas hover:border-action",
            )}
          >
            {days} days
          </Link>
        ))}
      </div>

      <Card className="overflow-hidden">
        <div className="relative overflow-x-auto" tabIndex={0} role="region" aria-label="Restock table">
          <table className="w-full min-w-[46rem] text-left">
            <caption className="sr-only">Stock left, sales pace and suggested order for each active product, most urgent first</caption>
            <thead className="bg-sky-50 text-sm text-muted">
              <tr>
                <th scope="col" className="px-5 py-3 font-semibold">Product</th>
                <th scope="col" className="px-5 py-3 font-semibold">Status</th>
                <th scope="col" className="px-5 py-3 text-right font-semibold">In stock</th>
                <th scope="col" className="px-5 py-3 text-right font-semibold">Sold</th>
                <th scope="col" className="px-5 py-3 text-right font-semibold">Runs out</th>
                <th scope="col" className="px-5 py-3 text-right font-semibold">Order</th>
              </tr>
            </thead>
            <tbody className="tabular divide-y divide-line">
              {rows.map((row) => (
                <tr key={row.productId}>
                  <th scope="row" className="px-5 py-3 font-medium">{row.name}</th>
                  <td className="px-5 py-3 whitespace-nowrap">
                    <Badge tone={URGENCY[row.urgency].tone}>{URGENCY[row.urgency].label}</Badge>
                  </td>
                  <td className="px-5 py-3 text-right">{row.quantity}</td>
                  <td className="px-5 py-3 text-right">{row.unitsSold}</td>
                  <td className="px-5 py-3 text-right whitespace-nowrap">
                    {row.quantity <= 0 ? "Now" : row.daysLeft === null ? "No recent sales" : `${row.daysLeft} days (${row.runsOutOn})`}
                  </td>
                  <td className="px-5 py-3 text-right font-semibold">{row.suggestedOrder > 0 ? row.suggestedOrder : "None"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card className="flex flex-col gap-2 p-6">
        <h2 className="font-semibold">How this is worked out</h2>
        <p>
          Pace = units sold ÷ {daysInRange(range).length} days. Runs out = stock ÷ pace. Order = pace × ({cover} days + {LEAD_DAYS} days for delivery) − stock,
          and always enough to get above the low-stock level.
        </p>
        <p className="text-sm text-muted">
          This is an average, so it can’t see a flu season or a sale coming. The {LEAD_DAYS}-day delivery time is our assumption. Cancelled orders are not counted.
        </p>
      </Card>
    </>
  );
}
