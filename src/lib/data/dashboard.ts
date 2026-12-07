import "server-only";
import { shiftDate } from "@/lib/domain/doses";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** Dose check-ins for the last `days` days (store dates), oldest first. */
export async function listMyCheckins(userId: string, today: string, days = 7) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("dose_checkins")
    .select("prescription_id, dose_date, dose_time")
    .eq("patient_id", userId)
    .gte("dose_date", shiftDate(today, -(days - 1)))
    .order("dose_date");
  if (error) throw error;
  return (data ?? []).map((row) => ({ rxId: row.prescription_id, date: row.dose_date, time: row.dose_time }));
}

export type InboxMessage = {
  id: string;
  body: string;
  /** Who it's from, by thread: the pharmacy (orders, refills) or the doctor (consults). */
  from: "pharmacy" | "doctor" | "you";
  kind: "message" | "status_update" | "pickup_ready";
  createdAt: string;
  unread: boolean;
  href: string;
};

/**
 * The latest messages on the customer's orders, refills and doctor requests.
 * Row Level Security only returns messages on the customer's own threads.
 */
export async function listMyInbox(userId: string, limit = 8): Promise<InboxMessage[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("messages")
    .select("id, body, kind, created_at, read_at, sender_id, order_id, refill_id, consult_id")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []).map((row) => ({
    id: row.id,
    body: row.body,
    kind: row.kind,
    createdAt: row.created_at,
    unread: !row.read_at && row.sender_id !== userId,
    from: row.sender_id === userId ? "you" : row.consult_id ? "doctor" : "pharmacy",
    href: row.order_id
      ? `/account/orders/${row.order_id}`
      : row.consult_id
        ? "/account/consults"
        : "/account/prescriptions",
  }));
}
