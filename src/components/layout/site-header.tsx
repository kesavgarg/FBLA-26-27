import { LogOut, ShoppingCart, UserRound } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { signOutAction } from "@/lib/auth/actions";
import { getSessionUser } from "@/lib/auth/session";
import { getCartCount } from "@/lib/data/cart";
import type { Role } from "@/lib/auth/roles";
import type { Dictionary } from "@/lib/i18n";
import { getDictionary } from "@/lib/i18n/server";
import type { DisplayPrefs } from "@/lib/preferences/display";
import { buttonClasses } from "@/components/ui/button";
import { Logo } from "./logo";
import { countTeamUnread } from "@/lib/data/team";
import { GlassTabs, type GlassTab } from "./glass-tabs";
import { AccessibilityMenu, LanguageSwitch } from "./preferences-menu";

export type NavLink = { href: string; label: string };

/**
 * The main tabs for each kind of visitor (the glass tab bar). Every role
 * gets at most five tabs on phones; wide screens add a couple more.
 * Footer links cover the rest (About, Help, Privacy), so nothing is lost.
 */
export function tabsFor(
  t: Dictionary,
  role: Role | null,
  teamUnread = 0,
): { wide: GlassTab[]; dock: GlassTab[] } {
  const tb = t.tabs;
  const shop: GlassTab = { href: "/shop", label: tb.shop, icon: "shop" };
  const relax: GlassTab = { href: "/relax", label: tb.relax, icon: "relax" };
  const services: GlassTab = {
    href: "/services",
    label: tb.services,
    icon: "services",
  };
  const help: GlassTab = { href: "/help", label: tb.help, icon: "help" };
  const profile: GlassTab = {
    href: "/account",
    label: tb.profile,
    icon: "profile",
  };
  const team: GlassTab = {
    href: "/team",
    label: tb.team,
    icon: "team",
    badge: teamUnread,
  };
  const backOffice: GlassTab = {
    href: "/staff",
    label: tb.backOffice,
    icon: "backOffice",
  };
  const doctor: GlassTab = {
    href: "/doctor",
    label: tb.doctor,
    icon: "doctor",
  };
  const admin: GlassTab = { href: "/owner", label: tb.admin, icon: "admin" };
  const today: GlassTab = {
    href: "/dashboard",
    label: tb.today,
    icon: "today",
  };

  switch (role) {
    case null:
      return {
        wide: [
          { href: "/", label: tb.home, icon: "home" },
          shop,
          relax,
          services,
          help,
        ],
        dock: [
          { href: "/", label: tb.home, icon: "home" },
          shop,
          relax,
          services,
          help,
        ],
      };
    case "customer":
      return {
        wide: [today, shop, relax, services, help, profile],
        dock: [today, shop, relax, help, profile],
      };
    case "staff":
      return {
        wide: [backOffice, team, shop, relax, services, profile],
        dock: [backOffice, team, shop, relax, profile],
      };
    case "doctor":
      return {
        wide: [doctor, backOffice, team, shop, relax, profile],
        dock: [doctor, backOffice, team, relax, profile],
      };
    case "owner":
      return {
        wide: [admin, backOffice, doctor, team, shop, relax, profile],
        dock: [admin, backOffice, team, shop, profile],
      };
  }
}

/** Plain link list (used by the footer and tests). */
export function navLinksFor(t: Dictionary, role: Role | null): NavLink[] {
  return tabsFor(t, role).wide.map(({ href, label }) => ({ href, label }));
}

export async function SiteHeader({ display }: { display: DisplayPrefs }) {
  const [{ t }, user] = await Promise.all([getDictionary(), getSessionUser()]);
  const [cartCount, teamUnread] = await Promise.all([
    user ? getCartCount() : 0,
    user && user.role !== "customer" ? countTeamUnread(user.id) : 0,
  ]);
  const tabs = tabsFor(t, user?.role ?? null, teamUnread);

  return (
    <>
      <header className="sticky top-0 z-40 print:hidden border-b border-line bg-canvas/90 backdrop-blur-md">
        <div className="wrap flex h-[4.5rem] items-center gap-3 sm:gap-6">
          <a href="#main" className="skip-link">
            {t.nav.skip}
          </a>
          <Logo />

          <Suspense fallback={<div className="hidden flex-1 wide:block" />}>
            <GlassTabs
              tabs={tabs.wide}
              label={t.tabs.label}
              className="hidden flex-1 justify-center wide:flex"
            />
          </Suspense>

          <div className="ml-auto flex items-center gap-2">
            <div className="hidden md:block">
              <LanguageSwitch />
            </div>
            <AccessibilityMenu initial={display} />
            {user && (
              <Link
                href="/cart"
                className="relative inline-flex size-11 items-center justify-center rounded-full border border-line text-ink hover:border-action hover:text-action"
              >
                <ShoppingCart className="size-5" aria-hidden="true" />
                <span className="sr-only">
                  {t.cart.title} ({cartCount})
                </span>
                {cartCount > 0 && (
                  <span
                    aria-hidden="true"
                    className="tabular absolute -top-1 -right-1 flex min-w-5 items-center justify-center rounded-full bg-action px-1 text-xs font-semibold text-white"
                  >
                    {cartCount}
                  </span>
                )}
              </Link>
            )}
            {user ? (
              // Icon-only here (the tab bar is full); Profile also has a labelled Sign out.
              <form action={signOutAction} className="hidden wide:block">
                <button
                  type="submit"
                  title={t.nav.signOut}
                  className="inline-flex size-11 items-center justify-center rounded-full border border-line text-ink hover:border-action hover:text-action"
                >
                  <LogOut className="size-5" aria-hidden="true" />
                  <span className="sr-only">{t.nav.signOut}</span>
                </button>
              </form>
            ) : (
              <Link href="/login" className={buttonClasses("primary")}>
                <UserRound className="size-4" aria-hidden="true" />
                {t.nav.signIn}
              </Link>
            )}
          </div>
        </div>
      </header>
      {/* Phones and tablets: the same tabs float at the bottom of the screen.
        Kept outside <header>: its backdrop blur would trap position:fixed. */}
      <Suspense>
        <GlassTabs
          tabs={tabs.dock}
          label={t.tabs.label}
          variant="dock"
          className="wide:hidden"
        />
      </Suspense>
    </>
  );
}
