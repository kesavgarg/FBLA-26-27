import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { isOutage } from "@/lib/domain/outage";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Role } from "./roles";

/** The small, safe view of the signed-in user that pages and actions use. */
export type SessionUser = {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  title: string | null;
  isDemo: boolean;
};

/**
 * Data Access Layer entry point: who is signed in?
 *
 * `auth.getUser()` asks Supabase Auth to verify the session token (it does
 * not just trust the cookie). The role is then read from `profiles`, which
 * users cannot edit. `cache()` means one lookup per request, even if many
 * components ask. `outage` is true when we could not find out because the
 * service did not answer, which is different from "nobody is signed in".
 */
const readSession = cache(async (): Promise<{ user: SessionUser | null; outage: boolean }> => {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (!user) return { user: null, outage: isOutage(authError) };

  const {
    data: profile,
    error,
    status,
  } = await supabase
    .from("profiles")
    .select("id, email, full_name, role, title, is_demo")
    .eq("id", user.id)
    .single();
  if (!profile) return { user: null, outage: isOutage(error, status) };

  return {
    user: {
      id: profile.id,
      email: profile.email,
      fullName: profile.full_name,
      role: profile.role,
      title: profile.title,
      isDemo: profile.is_demo,
    },
    outage: false,
  };
});

/** The signed-in user, or null for visitors (and during an outage). */
export async function getSessionUser(): Promise<SessionUser | null> {
  return (await readSession()).user;
}

/**
 * Use at the top of every protected page and every Server Action.
 * Sends signed-out visitors to /login and wrong roles to /forbidden.
 * Returns the verified user so the caller can use their id safely.
 */
export async function requireRole(allowed: readonly Role[], returnTo?: string): Promise<SessionUser> {
  const { user, outage } = await readSession();
  // Don't tell a signed-in customer to sign in again: show the error page.
  if (outage) throw new Error("DATABASE_UNREACHABLE");
  if (!user) {
    redirect(returnTo ? `/login?next=${encodeURIComponent(returnTo)}` : "/login");
  }
  if (!allowed.includes(user.role)) {
    redirect("/forbidden");
  }
  return user;
}
