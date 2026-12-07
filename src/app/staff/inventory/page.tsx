import { AlertTriangle, ChevronDown } from "lucide-react";
import Link from "next/link";
import {
  AddProductForm,
  EditProductForm,
  InventoryRowForm,
} from "@/components/staff/inventory-forms";
import { Alert } from "@/components/ui/alert";
import { Badge, Card } from "@/components/ui/card";
import { requireRole } from "@/lib/auth/session";
import { listInventory } from "@/lib/data/staff";
import { getStockStatus } from "@/lib/domain/inventory";
import { en } from "@/lib/i18n/en";

export const metadata = { title: "Staff · Inventory" };

/**
 * Inventory: low-stock alerts first, then every product with editable
 * stock, price and availability, then a form to add a product. Each save
 * runs staff_update_product(), which writes an audit-log entry.
 */
export default async function InventoryPage() {
  await requireRole(["staff", "doctor", "owner"], "/staff/inventory");
  const products = await listInventory();
  const alerts = products.filter(
    (p) =>
      p.isActive &&
      getStockStatus(p.quantity, p.lowStockThreshold) !== "in_stock",
  );

  return (
    <>
      <div>
        <h1 className="text-[2rem] font-semibold tracking-tight">Inventory</h1>
        <p className="text-lg text-ink/80">
          Change stock, prices and availability, edit what the shop shows, add
          new products, and see what needs reordering. Prices are fictional.
        </p>
      </div>

      {alerts.length > 0 && (
        <Alert
          tone="warning"
          title={`${alerts.length} products low or out of stock`}
        >
          <ul className="mt-1 flex flex-wrap gap-2">
            {alerts.map((p) => (
              <li key={p.id}>
                <Badge tone={p.quantity === 0 ? "danger" : "warning"}>
                  <AlertTriangle className="size-3.5" aria-hidden="true" />
                  {p.name}: {p.quantity}
                </Badge>
              </li>
            ))}
          </ul>
        </Alert>
      )}

      <ul className="divide-y divide-line rounded-[var(--radius-card)] border border-line bg-canvas">
        {products.map((product) => {
          const status = getStockStatus(
            product.quantity,
            product.lowStockThreshold,
          );
          return (
            <li key={product.id} className="flex flex-col gap-3 px-5 py-4">
              <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:gap-6">
                <div className="min-w-0 xl:w-80">
                  <Link
                    href={`/shop/${product.slug}`}
                    className="font-semibold hover:text-action"
                  >
                    {product.name}
                  </Link>
                  <div className="mt-1 flex flex-wrap gap-2">
                    <span className="text-sm text-muted">
                      {en.shop.categories[product.category]}
                    </span>
                    {!product.isActive && <Badge tone="neutral">Hidden</Badge>}
                    {product.requiresRx && <Badge tone="warning">Rx</Badge>}
                    {status === "out_of_stock" && (
                      <Badge tone="danger">Out</Badge>
                    )}
                    {status === "low_stock" && (
                      <Badge tone="warning">Low</Badge>
                    )}
                    {product.isFeatured && <Badge tone="info">Featured</Badge>}
                  </div>
                </div>
                <InventoryRowForm product={product} />
              </div>
              <details className="group">
                <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 font-semibold text-action hover:underline [&::-webkit-details-marker]:hidden">
                  <ChevronDown
                    className="size-4 transition-transform group-open:rotate-180"
                    aria-hidden="true"
                  />
                  Edit details
                  <span className="sr-only"> for {product.name}</span>
                </summary>
                <div className="mt-3 rounded-[var(--radius-field)] bg-sky-50/60 p-4">
                  <EditProductForm product={product} />
                </div>
              </details>
            </li>
          );
        })}
      </ul>

      <Card className="flex flex-col gap-5 p-6 sm:p-8">
        <h2 className="text-xl font-semibold">Add a product</h2>
        <AddProductForm />
      </Card>
    </>
  );
}
