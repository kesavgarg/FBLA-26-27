/**
 * Save the public product catalog to src/lib/data/backup-catalog.json.
 *
 *   npm run backup:catalog
 *
 * The site shows this copy if the database can't be reached, so visitors
 * still see the shop instead of an error page. It reads with the PUBLIC key,
 * so it can only ever contain what any signed-out visitor may already see.
 * Stock is left out on purpose: an old stock count would be wrong.
 */
import { writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

const { data: products, error } = await supabase
  .from("products")
  .select("id, slug, name, name_es, description, description_es, category, price_cents, requires_rx, is_featured, active_ingredient, image_alt")
  .eq("is_active", true)
  .order("slug");
if (error) throw new Error(`Could not read products: ${error.message}`);
if (products.length === 0) throw new Error("No products found. Run: npm run seed:users");

writeFileSync("src/lib/data/backup-catalog.json", `${JSON.stringify(products, null, 2)}\n`);
console.log(`Saved ${products.length} products to src/lib/data/backup-catalog.json`);
