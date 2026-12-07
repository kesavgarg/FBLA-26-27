"use server";

/**
 * Dashboard and team-chat actions. Same order as every other action:
 * requireRole → validate → database function (re-checks ownership and
 * roles) → refresh the page.
 */
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth/session";
import { storeToday } from "@/lib/domain/refills";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { field, type ActionResult } from "./result";

const DoseInput = z.object({
  rxId: z.uuid(),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  taken: z.enum(["1", "0"]),
});

/** Mark today's dose as taken (or undo it). */
export async function setDoseTakenAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  await requireRole(["customer", "staff", "doctor", "owner"], "/dashboard");
  const input = DoseInput.safeParse({ rxId: field(formData, "rxId"), time: field(formData, "time"), taken: field(formData, "taken") });
  if (!input.success) return { status: "error", message: "That dose couldn’t be updated." };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("set_dose_taken", {
    p_rx: input.data.rxId,
    p_date: storeToday(),
    p_time: input.data.time,
    p_taken: input.data.taken === "1",
  });
  if (error) return { status: "error", message: "That dose couldn’t be updated. Check that the prescription is still active." };
  revalidatePath("/dashboard");
  return { status: "success" };
}

const TEAM = ["staff", "doctor", "owner"] as const;

/** Send a direct message to a teammate. */
export async function sendTeamMessageAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  await requireRole(TEAM, "/team");
  const to = z.uuid().safeParse(field(formData, "to"));
  const body = z.string().trim().min(1).max(1000).safeParse(field(formData, "body"));
  if (!to.success) return { status: "error", message: "Choose who to message." };
  if (!body.success) return { status: "error", fieldErrors: { body: "Write a message of 1 to 1,000 characters." } };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("send_team_message", { p_recipient: to.data, p_body: body.data });
  if (error) return { status: "error", message: "The message couldn’t be sent. Please try again." };
  revalidatePath("/team");
  return { status: "success" };
}

/** Mark a conversation as read (called when it is opened). */
export async function markTeamReadAction(from: string): Promise<void> {
  await requireRole(TEAM, "/team");
  const id = z.uuid().safeParse(from);
  if (!id.success) return;
  const supabase = await createSupabaseServerClient();
  await supabase.rpc("mark_team_read", { p_from: id.data });
}
