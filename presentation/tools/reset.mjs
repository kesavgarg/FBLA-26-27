// Restores the LOCAL demo data. Usage: node --env-file=.env.local presentation/tools/reset.mjs
import { createClient } from "@supabase/supabase-js";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(url)) throw new Error("Local database only.");
const { error } = await createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }).rpc("reset_demo_data");
console.log(error ? "reset failed: " + error.message : "demo reset");
