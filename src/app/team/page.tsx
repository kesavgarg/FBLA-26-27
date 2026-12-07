import Link from "next/link";
import { ChatComposer, ChatLive } from "@/components/team/chat-client";
import { requireRole } from "@/lib/auth/session";
import type { Role } from "@/lib/auth/roles";
import { listConversation, listTeammates } from "@/lib/data/team";
import { fillTemplate } from "@/lib/domain/db-errors";
import { getDictionary } from "@/lib/i18n/server";
import { cx } from "@/lib/utils";

export const metadata = { title: "Team chat" };

const ROLE_COLOURS: Record<Role, string> = {
  owner: "bg-ink text-white",
  doctor: "bg-success text-white",
  staff: "bg-action text-white",
  customer: "bg-sky-200 text-ink",
};

function Avatar({ name, role, size = "md" }: { name: string; role: Role; size?: "md" | "lg" }) {
  const initials = name.replace(/^Dr\.\s*/, "").split(" ").map((p) => p[0]).slice(0, 2).join("");
  return (
    <span aria-hidden="true" className={cx("flex shrink-0 items-center justify-center rounded-full font-semibold", ROLE_COLOURS[role], size === "lg" ? "size-11" : "size-10 text-sm")}>
      {initials}
    </span>
  );
}

/**
 * Team chat: direct messages between pharmacists, doctors and admins
 * (for example, the doctor asking the admin to stock a product).
 * The list of people is on the left; the open conversation on the right.
 */
export default async function TeamPage({ searchParams }: PageProps<"/team">) {
  const me = await requireRole(["staff", "doctor", "owner"], "/team");
  const { t, locale } = await getDictionary();
  const params = await searchParams;
  const people = await listTeammates(me.id);
  const wanted = typeof params.with === "string" ? params.with : undefined;
  const other = people.find((p) => p.id === wanted) ?? (wanted ? undefined : people.find((p) => p.lastAt)) ?? undefined;
  const messages = other ? await listConversation(me.id, other.id) : [];
  const time = (iso: string) => new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/New_York" }).format(new Date(iso));

  return (
    <div className="wrap flex flex-col gap-6 py-8 lg:py-10">
      <div className="flex flex-col gap-2">
        <h1 className="text-[2.2rem] leading-tight font-semibold tracking-tight">{t.team.title}</h1>
        <p className="text-lg text-ink/80">{t.team.subtitle}</p>
      </div>

      <div className="grid overflow-hidden rounded-[var(--radius-card)] border border-line bg-canvas shadow-soft md:grid-cols-[18rem_1fr]">
        {/* People */}
        <nav aria-label={t.team.people} className="border-b border-line bg-sky-50 md:border-r md:border-b-0">
          <h2 className="px-4 pt-4 pb-2 text-xs font-bold tracking-wider text-muted uppercase">{t.team.people}</h2>
          <ul className="flex gap-1 overflow-x-auto px-2 pb-3 md:flex-col md:overflow-visible">
            {people.map((person) => {
              const open = person.id === other?.id;
              return (
                <li key={person.id} className="shrink-0">
                  <Link
                    href={`/team?with=${person.id}`}
                    aria-current={open ? "page" : undefined}
                    className={cx("flex min-h-14 items-center gap-3 rounded-[var(--radius-field)] px-2 py-2", open ? "bg-canvas shadow-soft" : "hover:bg-canvas/70")}
                  >
                    <Avatar name={person.fullName} role={person.role} />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate font-semibold">{person.fullName}</span>
                      <span className="truncate text-xs text-muted">{t.roles[person.role]}</span>
                    </span>
                    {person.unread > 0 && (
                      <span className="tabular flex min-w-5 items-center justify-center rounded-full bg-danger px-1.5 text-xs font-bold text-white">
                        {person.unread}
                        <span className="sr-only"> {fillTemplate(t.team.unread, [String(person.unread)])}</span>
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Conversation */}
        <section aria-label={other ? other.fullName : t.team.title} className="flex min-h-[28rem] flex-col">
          {!other ? (
            <p className="m-auto max-w-sm p-8 text-center text-muted">{t.team.pick}</p>
          ) : (
            <>
              <header className="flex items-center gap-3 border-b border-line px-5 py-3">
                <Avatar name={other.fullName} role={other.role} size="lg" />
                <div>
                  <p className="font-semibold">{other.fullName}</p>
                  <p className="text-sm text-muted">{other.title ?? t.roles[other.role]}</p>
                </div>
              </header>
              <ol className="flex max-h-[32rem] flex-1 flex-col gap-1 overflow-y-auto px-5 py-4" aria-live="polite">
                {messages.length === 0 && <li className="m-auto text-muted">{t.team.empty}</li>}
                {messages.map((message, i) => {
                  const mine = message.senderId === me.id;
                  const name = mine ? t.team.you : other.fullName;
                  const role = mine ? me.role : other.role;
                  const grouped = i > 0 && messages[i - 1].senderId === message.senderId;
                  return (
                    <li key={message.id} className={cx("flex gap-3 rounded-[var(--radius-field)] px-2 hover:bg-sky-50", grouped ? "py-0.5" : "mt-2 py-1.5")}>
                      {grouped ? <span className="w-10 shrink-0" /> : <Avatar name={mine ? me.fullName : other.fullName} role={role} />}
                      <div className="min-w-0">
                        {!grouped && (
                          <p className="flex items-baseline gap-2">
                            <span className={cx("font-semibold", mine && "text-action")}>{name}</span>
                            <span className="text-xs text-muted">{time(message.createdAt)}</span>
                          </p>
                        )}
                        <p className="break-words whitespace-pre-wrap text-ink/90">{message.body}</p>
                      </div>
                    </li>
                  );
                })}
                <li id="chat-end" aria-hidden="true" />
              </ol>
              <div className="border-t border-line p-3">
                <ChatComposer to={other.id} placeholder={fillTemplate(t.team.placeholder, [other.fullName])} sendLabel={t.team.send} />
              </div>
              <ChatLive from={other.id} count={messages.length} />
            </>
          )}
        </section>
      </div>
    </div>
  );
}
