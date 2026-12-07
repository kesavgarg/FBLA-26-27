import { Accessibility, ArrowRight, FlaskConical, Leaf, PawPrint, Pill, SearchCheck, Syringe, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { fillTemplate } from "@/lib/domain/db-errors";
import type { Dictionary } from "@/lib/i18n";

/**
 * Goodson Drug Co.'s real services, as listed on goodsondrugs.com and
 * confirmed in our call with the store. Two of them link to the new shop
 * sections (home medical equipment, old-time remedies).
 */
const SERVICES: { key: keyof Dictionary["services"]["items"]; icon: LucideIcon; shop?: { category: string; label: keyof Dictionary["shop"]["categories"] } }[] = [
  { key: "rx", icon: Pill },
  { key: "compounding", icon: FlaskConical },
  { key: "pets", icon: PawPrint },
  { key: "immunizations", icon: Syringe },
  { key: "homeMedical", icon: Accessibility, shop: { category: "home_medical", label: "home_medical" } },
  { key: "hardToFind", icon: SearchCheck },
  { key: "remedies", icon: Leaf, shop: { category: "remedies", label: "remedies" } },
];

export function ServicesGrid({ t, limit }: { t: Dictionary; limit?: number }) {
  const list = limit ? SERVICES.slice(0, limit) : SERVICES;
  return (
    <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
      {list.map(({ key, icon: Icon, shop }) => {
        const item = t.services.items[key];
        return (
          <li key={key} className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-line bg-canvas p-6 shadow-soft">
            <span className="flex size-12 items-center justify-center rounded-2xl bg-sky-100 text-action">
              <Icon className="size-6" aria-hidden="true" />
            </span>
            <h3 className="text-lg font-semibold">{item.title}</h3>
            <p className="flex-1 text-ink/80">{item.body}</p>
            {shop && (
              <Link href={`/shop?category=${shop.category}`} className="inline-flex min-h-11 items-center gap-1.5 self-start font-semibold text-action hover:underline">
                {fillTemplate(t.services.shopSection, [t.shop.categories[shop.label]])}
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}
