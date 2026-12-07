import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Role } from "@/lib/auth/roles";

export type Teammate = { id: string; fullName: string; role: Role; title: string | null; unread: number; lastAt: string | null; lastBody: string | null };
export type TeamMessage = { id: string; senderId: string; body: string; createdAt: string };

/**
 * Everyone on the team (staff, doctors, owners) except me, with unread
 * counts and the latest message, newest conversation first.
 */
export async function listTeammates(meId: string): Promise<Teammate[]> {
  const supabase = await createSupabaseServerClient();
  const [{ data: people, error }, { data: msgs, error: msgError }] = await Promise.all([
    supabase.from("profiles").select("id, full_name, role, title").in("role", ["staff", "doctor", "owner"]).neq("id", meId),
    supabase.from("team_messages").select("sender_id, recipient_id, body, created_at, read_at").order("created_at", { ascending: false }).limit(400),
  ]);
  if (error) throw error;
  if (msgError) throw msgError;

  return (people ?? [])
    .map((p) => {
      const thread = (msgs ?? []).filter((m) => m.sender_id === p.id || m.recipient_id === p.id);
      return {
        id: p.id,
        fullName: p.full_name,
        role: p.role,
        title: p.title,
        unread: thread.filter((m) => m.sender_id === p.id && !m.read_at).length,
        lastAt: thread[0]?.created_at ?? null,
        lastBody: thread[0]?.body ?? null,
      };
    })
    .sort((a, b) => (b.lastAt ?? "").localeCompare(a.lastAt ?? "") || a.fullName.localeCompare(b.fullName));
}

/** The conversation between me and one teammate, oldest first. */
export async function listConversation(meId: string, otherId: string): Promise<TeamMessage[]> {
  // Both ids go into a filter string, so only accept real UUIDs.
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!UUID.test(meId) || !UUID.test(otherId)) return [];
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("team_messages")
    .select("id, sender_id, body, created_at")
    .or(`and(sender_id.eq.${meId},recipient_id.eq.${otherId}),and(sender_id.eq.${otherId},recipient_id.eq.${meId})`)
    .order("created_at")
    .limit(200);
  if (error) throw error;
  return (data ?? []).map((m) => ({ id: m.id, senderId: m.sender_id, body: m.body, createdAt: m.created_at }));
}

/** How many unread team messages I have (for the tab badge). */
export async function countTeamUnread(meId: string): Promise<number> {
  const supabase = await createSupabaseServerClient();
  const { count } = await supabase
    .from("team_messages")
    .select("id", { count: "exact", head: true })
    .eq("recipient_id", meId)
    .is("read_at", null);
  return count ?? 0;
}
