import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "./database.types";
import { getPublicSupabaseEnv } from "./env";

/**
 * Give up on a request after 8 seconds, so an unreachable database shows a
 * clear message instead of a page that loads forever.
 */
const fetchWithTimeout: typeof fetch = (input, init) =>
  fetch(input, { ...init, signal: init?.signal ?? AbortSignal.timeout(8000) });

/**
 * Supabase client for Server Components, Server Actions and Route Handlers.
 *
 * It acts AS THE SIGNED-IN USER (their session cookie is attached), so every
 * query is filtered by Row Level Security. Create a new one per request.
 */
export async function createSupabaseServerClient() {
  const { url, anonKey } = getPublicSupabaseEnv();
  const cookieStore = await cookies();

  return createServerClient<Database>(url, anonKey, {
    global: { fetch: fetchWithTimeout },
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Server Components cannot set cookies. That's fine: proxy.ts
          // refreshes the session cookie on every request instead.
        }
      },
    },
  });
}
