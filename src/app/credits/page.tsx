import { PRODUCT_PHOTOS } from "@/lib/product-photos";
import { getDictionary } from "@/lib/i18n/server";
import { fillTemplate } from "@/lib/domain/db-errors";

export const metadata = { title: "Photo credits" };

/** Every product photo with its author, license and source (required by CC BY). */
export default async function CreditsPage() {
  const { t } = await getDictionary();
  const rows = Object.entries(PRODUCT_PHOTOS).sort(([a], [b]) => a.localeCompare(b));
  return (
    <div className="wrap flex flex-col gap-8 py-12 lg:py-16">
      <div className="flex max-w-3xl flex-col gap-3">
        <h1 className="text-[2.4rem] leading-tight font-semibold tracking-tight">{t.credits.title}</h1>
        <p className="text-lg text-ink/80">{t.credits.subtitle}</p>
      </div>
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {rows.map(([slug, credit]) => (
          <li key={slug} className="flex gap-4 rounded-[var(--radius-card)] border border-line bg-canvas p-4">
            {/* eslint-disable-next-line @next/next/no-img-element -- small local thumbnails */}
            <img src={`/products/photos/${slug}.webp`} alt="" width={96} height={84} loading="lazy" className="h-[84px] w-24 shrink-0 rounded-xl object-cover" />
            <div className="flex min-w-0 flex-col gap-1 text-sm">
              <p className="truncate font-semibold" title={credit.title}>
                {credit.title}
              </p>
              <p className="text-ink/80">{fillTemplate(t.credits.by, [credit.creator])}</p>
              <p>
                {t.credits.license}:{" "}
                {credit.licenseUrl ? (
                  <a href={credit.licenseUrl} className="font-semibold text-action hover:underline" rel="license noopener" target="_blank">
                    {credit.license}
                  </a>
                ) : (
                  <span className="font-semibold">{credit.license}</span>
                )}
                {credit.source && (
                  <>
                    {" · "}
                    <a href={credit.source} className="font-semibold text-action hover:underline" rel="noopener" target="_blank">
                      {t.credits.source}
                    </a>
                  </>
                )}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
