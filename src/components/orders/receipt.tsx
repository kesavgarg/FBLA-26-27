import { PriceSummary } from "@/components/shop/price-summary";
import type { OrderDetail } from "@/lib/data/orders";
import { fillTemplate } from "@/lib/domain/db-errors";
import { formatStoreDateTime } from "@/lib/domain/slots";
import { formatCents } from "@/lib/format";
import type { Dictionary, Locale } from "@/lib/i18n";

/**
 * One-page paper receipt. Invisible on screen; when the order page is
 * printed, this replaces everything else.
 */
export function Receipt({ order, t, locale, taxRateBps }: { order: OrderDetail; t: Dictionary; locale: Locale; taxRateBps: number }) {
  return (
    <section className="hidden max-w-[36rem] flex-col gap-6 print:flex">
      <div>
        <p className="text-2xl font-semibold">{t.brand.name}</p>
        <p>{t.brand.address}</p>
      </div>
      <div>
        <h2 className="text-xl font-semibold">
          {t.orders.receiptTitle} {order.orderNumber}
        </h2>
        <p>{fillTemplate(t.orders.placedOn, [formatStoreDateTime(order.createdAt, locale)])}</p>
        <p>{t.orders.status[order.status]}</p>
      </div>
      <ul className="tabular divide-y divide-line border-y border-line">
        {order.items.map((item) => (
          <li key={item.productId} className="flex justify-between gap-4 py-2">
            <span>
              {item.quantity} × {item.name} ({formatCents(item.unitPriceCents)})
            </span>
            <span>{formatCents(item.quantity * item.unitPriceCents)}</span>
          </li>
        ))}
      </ul>
      <PriceSummary totals={order} t={t} taxRateBps={taxRateBps} totalLabel={t.orders.total} />
      <p className="text-sm">{t.orders.receiptNote}</p>
    </section>
  );
}
