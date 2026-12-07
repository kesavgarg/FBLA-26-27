import { MapPin, Phone } from "lucide-react";
import { ServicesGrid } from "@/components/services/services-grid";
import { buttonClasses } from "@/components/ui/button";
import { getDictionary } from "@/lib/i18n/server";

export const metadata = { title: "Pharmacy services" };

/** Everything Goodson offers beyond the online shop. */
export default async function ServicesPage() {
  const { t } = await getDictionary();
  return (
    <div className="wrap flex flex-col gap-10 py-12 lg:py-16">
      <div className="flex flex-col gap-4">
        <h1 className="text-[2.4rem] leading-tight font-semibold tracking-tight">{t.services.title}</h1>
        <p className="max-w-2xl text-lg text-ink/80">{t.services.subtitle}</p>
        <div className="flex flex-wrap items-center gap-4">
          <a href="tel:+17708875040" className={buttonClasses("primary")}>
            <Phone className="size-4" aria-hidden="true" />
            {t.services.call}
          </a>
          <p className="flex items-center gap-2 text-muted">
            <MapPin className="size-4 text-action" aria-hidden="true" />
            {t.services.visit}
          </p>
        </div>
      </div>
      <ServicesGrid t={t} />
    </div>
  );
}
