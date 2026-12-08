import { ArrowRight, ClipboardPlus, Fingerprint, MessageCircleQuestion, Package } from "lucide-react";
import { HeroWordmark } from "@/components/home/hero-wordmark";
import HoneyFold from "@/components/effects/honey-fold";
import { ShopPreview } from "@/components/home/shop-preview";
import { ServicesGrid } from "@/components/services/services-grid";
import { LiquidGlass } from "@/components/effects/liquid-glass";
import { ButtonLink, buttonClasses } from "@/components/ui/button";
import { getSessionUser } from "@/lib/auth/session";
import { homePathForRole } from "@/lib/auth/roles";
import { getDictionary } from "@/lib/i18n/server";
import Link from "next/link";
import { redirect } from "next/navigation";

/**
 * Home page.
 *   1. Hero: navy ground, the interactive "Goodson" wordmark, the promise.
 *   2. Shop: search, categories and featured products (live stock).
 *   3. Refill band: the three-step refill, on a liquid-glass surface.
 *   4. Heritage: three dates from the store's public history.
 */
export default async function HomePage() {
  const [{ t, locale }, user] = await Promise.all([getDictionary(), getSessionUser()]);
  // Signed-in visitors skip the public page and go to their own dashboard.
  if (user) redirect(homePathForRole(user.role));
  const primaryHref = "/login";

  return (
    <>
      {/* 1. Hero ------------------------------------------------------- */}
      <section className="relative overflow-hidden bg-[#0B1E30] text-white" aria-labelledby="hero-title">
        {/* Quiet satin backdrop: muted navy and baby blue, faint and desaturated */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ opacity: 0.16, filter: "saturate(0.4)" }}>
          <HoneyFold background="#7FA7C4" baseColor="#2A5C82" accentColor="#0B1E30" speed={22} hover={0} />
        </div>
        <div className="wrap flex flex-wrap items-center justify-between gap-3 pt-10 text-[0.94rem] text-sky-100/80 lg:pt-14">
          <p className="font-medium text-sky-300">{t.brand.since}</p>
          <p>{t.home.heroNote}</p>
        </div>

        <HeroWordmark />

        <div className="wrap grid gap-10 pb-14 lg:grid-cols-[1.25fr_1fr] lg:items-end lg:pb-20">
          <div className="flex flex-col gap-5">
            <h1 id="hero-title" className="max-w-2xl text-[2.3rem] leading-[1.08] font-semibold tracking-tight sm:text-[3.2rem]">
              {t.home.heroTitle}
            </h1>
            <p className="max-w-xl text-lg text-sky-100/85 sm:text-xl">{t.home.heroBody}</p>
          </div>
          <div className="flex flex-col gap-6 lg:items-end">
            <div className="flex flex-wrap gap-3">
              <Link
                href={primaryHref}
                className={buttonClasses("bright", "lg")}
              >
                {user ? <ArrowRight className="size-5" aria-hidden="true" /> : <Fingerprint className="size-5" aria-hidden="true" />}
                {user ? t.nav.account : t.nav.signIn}
              </Link>
              {!user && (
                <Link
                  href="/register"
                  className={buttonClasses("outline", "lg")}
                >
                  {t.auth.createAccount}
                </Link>
              )}
            </div>
            <p className="font-serif text-xl text-sky-100 lg:text-right">
              “{t.brand.motto}”
              {t.brand.mottoNote && <span className="block text-base text-sky-100/70">{t.brand.mottoNote}</span>}
            </p>
          </div>
        </div>
      </section>

      {/* Hero exit: the same satin pattern fades from navy blue into a faint beige, then into the white page. */}
      <div aria-hidden="true" className="pointer-events-none relative h-56 overflow-hidden bg-white lg:h-72">
        <div
          className="absolute inset-0 bg-[#0B1E30]"
          style={{ maskImage: "linear-gradient(to bottom, #000 0%, transparent 65%)", WebkitMaskImage: "linear-gradient(to bottom, #000 0%, transparent 65%)" }}
        >
          <div className="absolute inset-0" style={{ opacity: 0.16, filter: "saturate(0.4)" }}>
            <HoneyFold background="#7FA7C4" baseColor="#2A5C82" accentColor="#0B1E30" speed={22} hover={0} />
          </div>
        </div>
        <div
          className="absolute inset-0"
          style={{ maskImage: "linear-gradient(to bottom, transparent 20%, #000 55%, transparent 100%)", WebkitMaskImage: "linear-gradient(to bottom, transparent 20%, #000 55%, transparent 100%)" }}
        >
          <div className="absolute inset-0" style={{ opacity: 0.22, filter: "saturate(0.5)" }}>
            <HoneyFold background="#D9C7A7" baseColor="#B89B6E" accentColor="#F3EDE2" speed={22} hover={0} />
          </div>
        </div>
      </div>

      {/* 2. Shop ---------------------------------------------------------- */}
      <ShopPreview t={t} locale={locale} />

      {/* 2b. Shortcuts ------------------------------------------------- */}
      <section className="pb-16 lg:pb-24" aria-labelledby="shortcuts-title">
        <div className="wrap flex flex-col gap-5">
          <h2 id="shortcuts-title" className="text-xl font-semibold">
            {t.home.shortcutsTitle}
          </h2>
          <ul className="grid gap-5 md:grid-cols-3">
            {[
              { href: user ? "/account/orders" : "/login?next=%2Faccount%2Forders", icon: <Package className="size-5" aria-hidden="true" />, ...t.home.shortcuts.track },
              { href: user ? "/account/health/check" : "/login?next=%2Faccount%2Fhealth%2Fcheck", icon: <ClipboardPlus className="size-5" aria-hidden="true" />, ...t.home.shortcuts.check },
              { href: "/help", icon: <MessageCircleQuestion className="size-5" aria-hidden="true" />, ...t.home.shortcuts.help },
            ].map((card) => (
              <li key={card.href}>
                <Link
                  href={card.href}
                  className="group flex h-full items-start gap-4 rounded-[var(--radius-card)] border border-line bg-canvas p-6 shadow-soft transition-[box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:shadow-lift"
                >
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-sky-100 text-action">{card.icon}</span>
                  <span className="flex flex-col gap-1">
                    <span className="flex items-center gap-1.5 text-lg font-semibold">
                      {card.title}
                      <ArrowRight className="size-4 text-action transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                    </span>
                    <span className="text-ink/80">{card.body}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 2c. Services (from our call with Goodson) ---------------------- */}
      <section className="pb-16 lg:pb-24" aria-labelledby="services-title">
        <div className="wrap flex flex-col gap-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex max-w-2xl flex-col gap-2">
              <h2 id="services-title" className="text-[1.9rem] leading-tight font-semibold tracking-tight">
                {t.services.homeTitle}
              </h2>
              <p className="text-lg text-ink/80">{t.services.homeBody}</p>
            </div>
            <Link href="/services" className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-action hover:underline">
              {t.services.all}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
          <ServicesGrid t={t} limit={3} />
        </div>
      </section>

      {/* 3. Refill band -------------------------------------------------- */}
      <section className="pb-16 lg:pb-24" aria-labelledby="refill-title">
        <div className="wrap">
          <LiquidGlass className="rounded-[28px] text-white">
            <div className="grid gap-10 p-8 sm:p-12 lg:grid-cols-[1fr_1.15fr] lg:gap-16 lg:p-16">
              <div className="flex flex-col items-start gap-5">
                <p className="rounded-[var(--radius-pill)] border border-white/25 bg-white/10 px-3 py-1 text-sm font-medium backdrop-blur-md">
                  {t.home.refillLabel}
                </p>
                <h2 id="refill-title" className="text-[2rem] leading-tight font-semibold tracking-tight sm:text-[2.6rem]">
                  {t.home.refillTitle}
                </h2>
                <p className="max-w-md text-lg text-white/85">{t.home.refillBody}</p>
                <ButtonLink
                  href={user ? "/account/prescriptions" : "/login?next=%2Faccount%2Fprescriptions"}
                  size="lg"
                  variant="bright"
                  className="mt-2"
                  icon={<Fingerprint className="size-5" aria-hidden="true" />}
                >
                  {user ? t.refills.title : t.home.refillCta}
                </ButtonLink>
              </div>
              <ol className="flex flex-col gap-3">
                {t.home.refillSteps.map((step, index) => (
                  <li
                    key={step.title}
                    className="flex gap-5 rounded-[var(--radius-card)] border border-white/20 bg-white/10 p-5 backdrop-blur-xl sm:p-6"
                  >
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white font-semibold text-ink tabular">
                      {index + 1}
                    </span>
                    <div>
                      <h3 className="text-lg font-semibold">{step.title}</h3>
                      <p className="text-white/80">{step.body}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </LiquidGlass>
        </div>
      </section>

      {/* 4. Heritage ------------------------------------------------------ */}
      <section className="border-t border-line bg-sky-50 py-16 lg:py-24" aria-labelledby="heritage-title">
        <div className="wrap grid gap-12 lg:grid-cols-[1fr_1.4fr] lg:gap-20">
          <div className="flex flex-col gap-4">
            <h2 id="heritage-title" className="font-serif text-[2.1rem] leading-tight font-semibold tracking-tight sm:text-[2.6rem]">
              {t.home.heritageTitle}
            </h2>
            <p className="max-w-md text-lg text-ink/80">{t.home.heritageBody}</p>
            <Link href="/about" className="inline-flex min-h-11 items-center gap-1.5 self-start font-semibold text-action hover:underline">
              {t.home.readStory}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
          <ol className="grid gap-px overflow-hidden rounded-[var(--radius-card)] border border-sky-200 bg-sky-200 sm:grid-cols-3">
            {t.home.heritage.map((item) => (
              <li key={item.year} className="flex flex-col gap-3 bg-canvas p-6">
                <span className="font-serif text-[2.4rem] leading-none font-semibold text-action tabular">{item.year}</span>
                <p className="text-ink/85">{item.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </>
  );
}
