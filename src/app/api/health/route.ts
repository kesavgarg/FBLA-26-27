import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { getPublicSupabaseEnv } from "@/lib/supabase/env";

export const dynamic = "force-dynamic"; // ask the database every time, never a saved answer

/**
 * GET /api/health → is the site able to reach its database?
 * 200 when it can, 503 when it can't. Says nothing else about the system.
 *
 * vercel.json also calls this once a day. Supabase pauses free projects
 * that get no traffic for about a week, which once took this site down; a
 * small daily query is meant to keep the project active.
 */
export async function GET() {
  const { url, anonKey } = getPublicSupabaseEnv();
  const supabase = createClient(url, anonKey, { auth: { persistSession: false } });
  const { error } = await supabase.from("products").select("id").limit(1).abortSignal(AbortSignal.timeout(5000)).retry(false);
  if (error) console.error("Health check failed:", error.message);
  return NextResponse.json({ database: error ? "unreachable" : "ok" }, { status: error ? 503 : 200, headers: { "Cache-Control": "no-store" } });
}
