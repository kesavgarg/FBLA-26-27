import {
  CalendarCheck,
  ChevronRight,
  ClipboardPlus,
  HeartPulse,
  KeyRound,
  LogOut,
  Mail,
  Package,
  Pill,
  ShoppingBag,
  ShoppingCart,
  Stethoscope,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { OrderStatusBadge } from "@/components/orders/order-tracker";
import { buttonClasses } from "@/components/ui/button";
import { signOutAction } from "@/lib/auth/actions";
import { getCartCount } from "@/lib/data/cart";
import { listMyConsults } from "@/lib/data/health";
import { listMyOrders, listMyPrescriptions } from "@/lib/data/orders";
import { requireRole } from "@/lib/auth/session";
import { fillTemplate } from "@/lib/domain/db-errors";
import { isOpenOrder } from "@/lib/domain/orders";
import { getRefillEligibility, storeToday } from "@/lib/domain/refills";
import { formatCents } from "@/lib/format";
import { getDictionary } from "@/lib/i18n/server";

export const metadata = { title: "Profile" };

function ActionCard({
  href,
  icon,
  title,
  body,
  highlight,
}: {
  href: string;
  icon: ReactNode;
  title: string;
  body: string;
  highlight?: boolean;
}) {
  return (
    <Link
      href={href}
      className={
        "group flex h-full flex-col gap-3 rounded-[var(--radius-card)] border p-6 shadow-soft transition-[box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:shadow-lift " +
        (highlight ? "border-sky-300 bg-sky-50" : "border-line bg-canvas")
      }
    >
      <span className="flex size-11 items-center justify-center rounded-full bg-sky-100 text-action">
        {icon}
      </span>
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="text-ink/80">{body}</p>
    </Link>
  );
}

/**
 * Profile hub: who you are, then one tile for everything you own here —
 * passkeys, orders, prescriptions, health profile, doctor requests and your
 * daily schedule — with live counts. Recent orders and prescriptions below.
 */
export default async function AccountPage() {
  const user = await requireRole(
    ["customer", "staff", "doctor", "owner"],
    "/account",
  );
  const { t, locale } = await getDictionary();
  const [orders, prescriptions, cartCount, consults] = await Promise.all([
    listMyOrders(),
    listMyPrescriptions(user.id, locale),
    getCartCount(),
    listMyConsults(user.id, locale),
  ]);
  const openConsults = consults.filter((c) =>
    ["submitted", "under_review", "needs_info"].includes(c.status),
  ).length;

  const today = storeToday();
  const refillable = prescriptions.filter(
    (rx) =>
      getRefillEligibility(
        {
          patientId: user.id,
          status: rx.status,
          expiresOn: rx.expiresOn,
          refillsRemaining: rx.refillsRemaining,
          hasOpenRefill: Boolean(rx.openRefill),
        },
        user.id,
        today,
      ) === "eligible",
  ).length;
  const openOrders = orders.filter((order) => isOpenOrder(order.status));
  const a = t.dashboard.actions;

  const pr = t.profile.sections;
  const initials = user.fullName
    .replace(/^Dr\.\s*/, "")
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("");

  return (
    <>
      {/* Who you are */}
      <section className="relative overflow-hidden rounded-[2rem] border border-line bg-gradient-to-br from-sky-100 via-canvas to-sky-50 p-6 shadow-soft sm:p-8">
        <div className="flex flex-wrap items-center gap-5">
          <span
            aria-hidden="true"
            className="flex size-20 items-center justify-center rounded-full bg-ink text-2xl font-semibold text-white shadow-lift"
          >
            {initials}
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <p className="text-sm font-semibold text-action">
              {t.profile.title}
            </p>
            <h1 className="text-[2rem] leading-tight font-semibold tracking-tight">
              {user.fullName}
            </h1>
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-ink/80">
              <span className="inline-flex items-center gap-1.5">
                <Mail className="size-4 text-muted" aria-hidden="true" />
                {user.email}
              </span>
              <span className="rounded-full bg-canvas px-2.5 py-0.5 text-sm font-semibold">
                {t.roles[user.role]}
              </span>
            </p>
          </div>
          <form action={signOutAction}>
            <button type="submit" className={buttonClasses("secondary")}>
              <LogOut className="size-4" aria-hidden="true" />
              {t.profile.signOut}
            </button>
          </form>
        </div>
        <p className="mt-4 max-w-2xl text-ink/80">{t.profile.subtitle}</p>
      </section>

      <section className="flex flex-col gap-4" aria-labelledby="quick-actions">
        <h2 id="quick-actions" className="text-xl font-semibold">
          {t.dashboard.quickActions}
        </h2>
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          <ActionCard
            href="/account/security"
            icon={<KeyRound className="size-5" aria-hidden="true" />}
            title={pr.security.title}
            body={pr.security.body}
            highlight
          />
          <ActionCard
            href="/dashboard"
            icon={<CalendarCheck className="size-5" aria-hidden="true" />}
            title={pr.today.title}
            body={pr.today.body}
          />
          <ActionCard
            href="/account/orders"
            icon={<Package className="size-5" aria-hidden="true" />}
            title={pr.orders.title}
            body={
              openOrders.length
                ? fillTemplate(a.orders.body, [String(openOrders.length)])
                : pr.orders.body
            }
            highlight={openOrders.length > 0}
          />
          <ActionCard
            href="/account/prescriptions"
            icon={<Pill className="size-5" aria-hidden="true" />}
            title={pr.prescriptions.title}
            body={
              refillable
                ? fillTemplate(a.refill.body, [String(refillable)])
                : pr.prescriptions.body
            }
            highlight={refillable > 0}
          />
          <ActionCard
            href="/account/health"
            icon={<HeartPulse className="size-5" aria-hidden="true" />}
            title={pr.health.title}
            body={pr.health.body}
          />
          <ActionCard
            href="/account/consults"
            icon={<Stethoscope className="size-5" aria-hidden="true" />}
            title={pr.consults.title}
            body={
              openConsults
                ? fillTemplate(a.consults.body, [String(openConsults)])
                : pr.consults.body
            }
            highlight={openConsults > 0}
          />
          <ActionCard
            href="/account/health/check"
            icon={<ClipboardPlus className="size-5" aria-hidden="true" />}
            title={a.health.title}
            body={a.health.body}
          />
          {cartCount > 0 ? (
            <ActionCard
              href="/cart"
              icon={<ShoppingCart className="size-5" aria-hidden="true" />}
              title={a.cart.title}
              body={fillTemplate(a.cart.body, [String(cartCount)])}
              highlight
            />
          ) : (
            <ActionCard
              href="/shop"
              icon={<ShoppingBag className="size-5" aria-hidden="true" />}
              title={a.shop.title}
              body={a.shop.body}
            />
          )}
        </div>
      </section>

      {prescriptions.length > 0 && (
        <section className="flex flex-col gap-4" aria-labelledby="my-rx">
          <div className="flex items-center justify-between gap-4">
            <h2 id="my-rx" className="text-xl font-semibold">
              {pr.prescriptions.title}
            </h2>
            <Link
              href="/account/prescriptions"
              className="font-semibold text-action hover:underline"
            >
              {t.profile.seeAll}
            </Link>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2">
            {prescriptions.slice(0, 4).map((rx) => (
              <li
                key={rx.id}
                className="flex items-center gap-3 rounded-[var(--radius-card)] border border-line bg-canvas p-4"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-sky-100 text-action">
                  <Pill className="size-5" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">
                    {rx.productName}
                  </span>
                  <span className="block truncate text-sm text-muted">
                    {rx.directions}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {orders.length > 0 && (
        <section
          className="flex flex-col gap-4"
          aria-labelledby="recent-orders"
        >
          <div className="flex items-center justify-between gap-4">
            <h2 id="recent-orders" className="text-xl font-semibold">
              {t.dashboard.recentOrders}
            </h2>
            <Link
              href="/account/orders"
              className="font-semibold text-action hover:underline"
            >
              {t.dashboard.seeAllOrders}
            </Link>
          </div>
          <ul className="divide-y divide-line rounded-[var(--radius-card)] border border-line">
            {orders.slice(0, 3).map((order) => (
              <li key={order.id}>
                <Link
                  href={`/account/orders/${order.id}`}
                  className="flex items-center gap-4 px-5 py-4 hover:bg-sky-50"
                >
                  <span className="tabular flex-1 font-medium">
                    {order.orderNumber}
                  </span>
                  <OrderStatusBadge status={order.status} t={t} />
                  <span className="tabular hidden w-24 text-right sm:block">
                    {formatCents(order.totalCents)}
                  </span>
                  <ChevronRight
                    className="size-5 text-muted"
                    aria-hidden="true"
                  />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
