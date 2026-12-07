import { ArrowUpRight, CalendarClock, ClipboardPlus, Flower2, Package, Pill, ShoppingBag, UserRound } from "lucide-react";
import Link from "next/link";
import { DoseButton } from "@/components/dashboard/dose-button";
import { InboxRow, Panel, RingGauge, WeekBars, type Sender } from "@/components/dashboard/widgets";
import { Badge } from "@/components/ui/card";
import { requireRole } from "@/lib/auth/session";
import { listMyCheckins, listMyInbox } from "@/lib/data/dashboard";
import { getHealthProfile } from "@/lib/data/health";
import { listMyOrders, listMyPrescriptions } from "@/lib/data/orders";
import { fillTemplate } from "@/lib/domain/db-errors";
import { adherenceByDay, buildTodaySchedule, doseTimesFor, nextDose, shiftDate, toMinutes } from "@/lib/domain/doses";
import { isOpenOrder } from "@/lib/domain/orders";
import { getRefillEligibility, storeToday } from "@/lib/domain/refills";
import { getDictionary } from "@/lib/i18n/server";
import { cx } from "@/lib/utils";

export const metadata = { title: "Today" };

const TZ = "America/New_York";

/** Minutes after midnight right now, in the store's time zone. */
function storeMinutesNow(now: Date) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return get("hour") * 60 + get("minute");
}

/**
 * The signed-in home page. Customers land here instead of the public home
 * page: today's medicine schedule (with "mark taken"), a week of doses,
 * messages from the pharmacy and doctor, and shortcuts.
 */
export default async function DashboardPage() {
  const user = await requireRole(["customer", "staff", "doctor", "owner"], "/dashboard");
  const { t, locale } = await getDictionary();
  const d = t.today;
  const now = new Date();
  const today = storeToday(now);
  const nowMin = storeMinutesNow(now);

  const [prescriptions, checkins, orders, inbox, health] = await Promise.all([
    listMyPrescriptions(user.id, locale),
    listMyCheckins(user.id, today, 7),
    listMyOrders(),
    listMyInbox(user.id, 6),
    getHealthProfile(user.id),
  ]);

  // ---- Medicine schedule -------------------------------------------------
  const scheduleRx = prescriptions.map((rx) => ({ id: rx.id, name: rx.productName, directions: rx.directions, status: rx.status, expiresOn: rx.expiresOn }));
  const takenToday = new Set(checkins.filter((c) => c.date === today).map((c) => `${c.rxId}@${c.time}`));
  const schedule = buildTodaySchedule(scheduleRx, today, nowMin, takenToday);
  const upNext = nextDose(schedule);
  const unreadable = scheduleRx.filter((rx) => rx.status === "active" && rx.expiresOn >= today && doseTimesFor(rx.directions).length === 0);
  const expired = prescriptions.filter((rx) => rx.status === "active" && rx.expiresOn < today);

  const dates = Array.from({ length: 7 }, (_, i) => shiftDate(today, i - 6));
  const week = adherenceByDay(scheduleRx, checkins, dates);
  const planned = week.reduce((sum, day) => sum + day.planned, 0);
  const taken = week.reduce((sum, day) => sum + day.taken, 0);
  const weekPercent = planned ? Math.round((taken / planned) * 100) : 0;

  const clock = (time: string) =>
    new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit", timeZone: "UTC" }).format(new Date(Date.UTC(2000, 0, 1, Math.floor(toMinutes(time) / 60), toMinutes(time) % 60)));
  const weekday = (date: string) => new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`));
  const ago = (iso: string) => new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: TZ }).format(new Date(iso));

  // ---- Counts --------------------------------------------------------------
  const active = prescriptions.filter((rx) => rx.status === "active" && rx.expiresOn >= today);
  const openOrders = orders.filter((order) => isOpenOrder(order.status));
  const refillsLeft = active.reduce((sum, rx) => sum + rx.refillsRemaining, 0);
  const refillable = prescriptions.filter(
    (rx) =>
      getRefillEligibility(
        { patientId: user.id, status: rx.status, expiresOn: rx.expiresOn, refillsRemaining: rx.refillsRemaining, hasOpenRefill: Boolean(rx.openRefill) },
        user.id,
        today,
      ) === "eligible",
  );

  // ---- Messages: reminders first, then the real message threads ------------
  type Row = { key: string; sender: Sender; name: string; time: string; body: string; href?: string; unread?: boolean; tag?: string };
  const rows: Row[] = [];
  const due = schedule.find((dose) => dose.state === "due");
  if (due) rows.push({ key: "due", sender: "reminder", name: d.inbox.from.goodson, tag: d.inbox.reminder, time: clock(due.time), body: fillTemplate(d.inbox.doseDue, [due.name]), unread: true });
  for (const order of openOrders.filter((o) => o.status === "ready_for_pickup")) {
    rows.push({ key: `ready-${order.id}`, sender: "pharmacy", name: d.inbox.from.pharmacy, time: ago(order.createdAt), body: fillTemplate(d.inbox.pickupReady, [order.orderNumber]), href: `/account/orders/${order.id}`, unread: true });
  }
  for (const rx of refillable.slice(0, 1)) {
    rows.push({ key: `refill-${rx.id}`, sender: "reminder", name: d.inbox.from.goodson, tag: d.inbox.reminder, time: "", body: fillTemplate(d.inbox.refillReady, [rx.productName]), href: "/account/prescriptions" });
  }
  for (const rx of expired.slice(0, 1)) {
    rows.push({ key: `expired-${rx.id}`, sender: "doctor", name: d.inbox.from.goodson, tag: d.inbox.reminder, time: "", body: fillTemplate(d.inbox.rxExpired, [rx.productName]), href: "/account/health/check" });
  }
  for (const message of inbox) {
    rows.push({ key: message.id, sender: message.from, name: d.inbox.from[message.from], time: ago(message.createdAt), body: message.body, href: message.href, unread: message.unread });
  }
  if (rows.length === 0) rows.push({ key: "welcome", sender: "goodson", name: d.inbox.from.goodson, time: "", body: d.inbox.welcome });

  const greeting = nowMin < 12 * 60 ? d.morning : nowMin < 17 * 60 ? d.afternoon : d.evening;
  const initials = user.fullName.split(" ").map((part) => part[0]).slice(0, 2).join("");
  const dateLine = new Intl.DateTimeFormat(locale, { weekday: "long", month: "long", day: "numeric", timeZone: TZ }).format(now);

  const shortcuts = [
    { href: "/shop", label: d.quick.shop, icon: ShoppingBag },
    { href: "/account/prescriptions", label: d.quick.refill, icon: Pill },
    { href: "/account/health/check", label: d.quick.check, icon: ClipboardPlus },
    { href: "/relax", label: d.quick.relax, icon: Flower2 },
    { href: "/account/orders", label: d.quick.orders, icon: Package },
    { href: "/account", label: d.quick.profile, icon: UserRound },
  ];

  return (
    <div className="dash-canvas">
      <div className="wrap flex flex-col gap-6 py-8 sm:py-10">
        {/* Heading row: greeting on the left, three live numbers on the right. */}
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex flex-col gap-2">
            <p className="text-muted">{dateLine}</p>
            <h1 className="text-[2.4rem] leading-[1.05] font-semibold tracking-tight sm:text-[3rem]">
              {greeting}, {user.fullName.split(" ")[0]}
            </h1>
            <p className="text-lg text-ink/75">{d.subtitle}</p>
          </div>
          <dl className="grid grid-cols-3 gap-3 sm:gap-8">
            {[
              { icon: CalendarClock, label: d.stats.nextDose, value: upNext ? clock(upNext.time) : d.stats.allDone },
              { icon: Pill, label: d.stats.activeRx, value: String(active.length) },
              { icon: Package, label: d.stats.openOrders, value: String(openOrders.length) },
            ].map((stat) => (
              <div key={stat.label} className="flex items-start gap-2">
                <stat.icon className="mt-1 size-4 shrink-0 text-action" aria-hidden="true" />
                <div>
                  <dd className="tabular text-xl font-semibold sm:text-2xl">{stat.value}</dd>
                  <dt className="text-xs text-muted sm:text-sm">{stat.label}</dt>
                </div>
              </div>
            ))}
          </dl>
        </div>

        <div className="grid gap-6 lg:grid-cols-[1fr_1fr] xl:grid-cols-[minmax(0,0.95fr)_minmax(0,0.95fr)_minmax(0,1.6fr)]">
          {/* Profile card */}
          <Panel title={t.profile.title} id="dash-profile" action={<Link href="/account" className="inline-flex size-9 items-center justify-center rounded-full border border-line text-muted hover:text-action" aria-label={t.profile.title}><ArrowUpRight className="size-4" aria-hidden="true" /></Link>}>
            <div className="flex items-center gap-3">
              <span className="flex size-12 items-center justify-center rounded-full bg-gradient-to-br from-sky-200 to-action text-lg font-semibold text-white" aria-hidden="true">
                {initials}
              </span>
              <div>
                <p className="font-semibold">{user.fullName}</p>
                <p className="text-sm text-muted">{t.roles[user.role]}</p>
              </div>
            </div>
            <dl className="flex flex-col gap-2 text-sm">
              <div className="flex justify-between gap-3 border-b border-line pb-2">
                <dt className="text-muted">{d.stats.refillsLeft}</dt>
                <dd className="tabular font-semibold">{refillsLeft}</dd>
              </div>
              <div className="flex justify-between gap-3 border-b border-line pb-2">
                <dt className="text-muted">{t.health.allergies}</dt>
                <dd className="font-semibold">{health.allergies.length}</dd>
              </div>
            </dl>
            {health.allergies.length > 0 && (
              <ul className="flex flex-wrap gap-2" aria-label={t.health.allergies}>
                {health.allergies.map((allergy) => (
                  <li key={allergy.id}>
                    <Badge tone="danger">{allergy.substance}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          {/* This week's doses as a gauge, plus the next dose on the dark card. */}
          <div className="flex flex-col gap-6">
            <Panel title={d.week.title} id="dash-gauge" action={<Badge tone="info">{taken}/{planned}</Badge>}>
              <RingGauge percent={weekPercent} value={`${weekPercent}%`} caption={d.week.subtitle} />
            </Panel>
            <section aria-labelledby="dash-next" className="flex flex-1 flex-col justify-between gap-6 rounded-[var(--radius-card)] bg-ink p-6 text-white shadow-lift">
              <div className="flex items-start justify-between gap-3">
                <h2 id="dash-next" className="text-2xl leading-tight font-semibold">
                  {d.stats.nextDose}
                </h2>
                <span className="rounded-full bg-white/10 px-3 py-1 text-sm font-semibold">{upNext ? clock(upNext.time) : "✓"}</span>
              </div>
              <p className="text-white/80">{upNext ? upNext.name : d.stats.allDone}</p>
              <div className="flex gap-2">
                <Link href="/account/prescriptions" className="inline-flex size-11 items-center justify-center rounded-full border border-white/25 hover:bg-white/10" aria-label={d.quick.refill}>
                  <Pill className="size-5" aria-hidden="true" />
                </Link>
                <Link href="/relax" className="inline-flex size-11 items-center justify-center rounded-full border border-white/25 hover:bg-white/10" aria-label={d.quick.relax}>
                  <Flower2 className="size-5" aria-hidden="true" />
                </Link>
              </div>
            </section>
          </div>

          {/* Week chart */}
          <Panel title={d.week.subtitle} id="dash-week" className="lg:col-span-2 xl:col-span-1">
            <WeekBars
              days={week.map((day) => ({ label: weekday(day.date), percent: day.percent, isToday: day.date === today }))}
              todayLabel={d.week.today}
              noneLabel={d.week.none}
            />
          </Panel>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Today's medicines */}
          <Panel title={d.schedule.title} id="dash-schedule">
            {schedule.length === 0 && unreadable.length === 0 ? (
              <p className="text-ink/75">{d.schedule.empty}</p>
            ) : (
              <ol className="flex flex-col">
                {schedule.map((dose) => (
                  <li key={`${dose.rxId}@${dose.time}`} className="flex items-center gap-4 border-b border-line py-3 last:border-b-0">
                    <span className="tabular w-20 shrink-0 text-lg font-semibold">{clock(dose.time)}</span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="font-medium">{dose.name}</span>
                      <span
                        className={cx(
                          "text-sm font-semibold",
                          dose.state === "taken" && "text-success",
                          dose.state === "due" && "text-action",
                          dose.state === "missed" && "text-danger",
                          dose.state === "upcoming" && "text-muted",
                        )}
                      >
                        {d.schedule.states[dose.state]}
                      </span>
                    </span>
                    <DoseButton rxId={dose.rxId} time={dose.time} taken={dose.state === "taken"} labels={{ mark: d.schedule.markTaken, undo: d.schedule.undo, name: dose.name }} />
                  </li>
                ))}
                {unreadable.map((rx) => (
                  <li key={rx.id} className="py-3 text-ink/80">
                    {fillTemplate(d.schedule.followLabel, [rx.name])}
                  </li>
                ))}
              </ol>
            )}
            {expired.map((rx) => (
              <p key={rx.id} className="rounded-[var(--radius-field)] bg-warning-soft px-4 py-3 text-sm text-warning">
                {fillTemplate(d.schedule.expired, [rx.productName])}
              </p>
            ))}
          </Panel>

          {/* Messages, chat-style */}
          <Panel title={d.inbox.title} id="dash-inbox">
            <ul className="flex flex-col">
              {rows.slice(0, 7).map((row) => (
                <InboxRow key={row.key} sender={row.sender} name={row.name} time={row.time} body={row.body} href={row.href} unread={row.unread} tag={row.tag} openLabel={d.inbox.open} />
              ))}
            </ul>
          </Panel>
        </div>

        {/* Shortcuts */}
        <nav aria-label={d.quick.title}>
          <ul className="grid grid-cols-3 gap-3 sm:grid-cols-6">
            {shortcuts.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-[var(--radius-card)] border border-line bg-canvas p-3 text-center text-sm font-semibold shadow-soft transition-transform hover:-translate-y-0.5 hover:text-action">
                  <item.icon className="size-5 text-action" aria-hidden="true" />
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </div>
  );
}
