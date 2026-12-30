import { NextResponse, type NextRequest } from "next/server";
import { requireRole } from "@/lib/auth/session";
import { loadAnalyticsData } from "@/lib/data/analytics";
import { listInventory } from "@/lib/data/staff";
import { toCsv, validateRange } from "@/lib/domain/analytics";
import { storeToday } from "@/lib/domain/refills";
import { forecastRestock, parseCoverDays } from "@/lib/domain/restock";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * GET /owner/restock/export?from=&to=&cover= → CSV of what to order.
 * Owner only; the export is recorded in the audit log.
 */
export async function GET(request: NextRequest) {
  await requireRole(["owner"]);
  const params = request.nextUrl.searchParams;
  const today = storeToday();
  const checked = validateRange(params.get("from") ?? "", params.get("to") ?? "", today);
  if (!checked.ok) return NextResponse.json({ error: `Invalid date range (${checked.reason}).` }, { status: 400 });

  const cover = parseCoverDays(params.get("cover") ?? undefined);
  const [{ orders }, inventory] = await Promise.all([loadAnalyticsData(checked.range, today), listInventory()]);
  const rows = forecastRestock(inventory, orders, checked.range, today, cover).filter((row) => row.suggestedOrder > 0);
  const csv = toCsv(
    ["Product", "In stock", "Units sold", "Days left", "Order quantity"],
    rows.map((row) => [row.name, row.quantity, row.unitsSold, row.daysLeft ?? "No recent sales", row.suggestedOrder]),
  );
  const note = `"Simulated data from fictional demo orders. Enough for ${cover} days, based on ${checked.range.from} to ${checked.range.to}."\r\n`;

  const supabase = await createSupabaseServerClient();
  await supabase.rpc("log_audit", {
    p_action: "report.exported",
    p_target_type: "report",
    p_target_id: "restock",
    p_details: { from: checked.range.from, to: checked.range.to, rows: rows.length },
  });

  return new NextResponse(note + csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="goodson-restock-${today}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
