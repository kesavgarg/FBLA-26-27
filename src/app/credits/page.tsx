import { getDictionary } from "@/lib/i18n/server";

export const metadata = { title: "Image credits" };

/** Where the pictures come from: our own 3D studio renders (see src/lib/three). */
export default async function CreditsPage() {
  const { t } = await getDictionary();
  const c = t.credits;
  return (
    <div className="wrap flex max-w-3xl flex-col gap-8 py-12 lg:py-16">
      <div className="flex flex-col gap-3">
        <h1 className="text-[2.4rem] leading-tight font-semibold tracking-tight">{c.title}</h1>
        <p className="text-lg text-ink/80">{c.subtitle}</p>
      </div>
      <section aria-labelledby="made-with" className="flex flex-col gap-3">
        <h2 id="made-with" className="text-xl font-semibold">
          {c.madeWith}
        </h2>
        <ul className="divide-y divide-line rounded-[var(--radius-card)] border border-line bg-canvas">
          {c.tools.map((tool) => (
            <li key={tool.name} className="flex flex-wrap items-baseline justify-between gap-2 px-5 py-4">
              <span className="font-semibold">{tool.name}</span>
              <span className="text-ink/80">{tool.note}</span>
            </li>
          ))}
        </ul>
      </section>
      <p className="text-ink/80">{c.note}</p>
    </div>
  );
}
