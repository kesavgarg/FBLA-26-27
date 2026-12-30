/**
 * Run the whole demo on this Mac with no internet.
 *
 *   npm run demo:offline -- --prepare   at home, WITH internet (builds the site)
 *   npm run demo:offline                at the venue, no internet needed
 *
 * It starts the local database, resets the demo data and serves the site at
 * http://localhost:3000. Stop it with Control-C.
 */
import { execFileSync, spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createServer } from "node:net";

function stop(message) {
  console.error(`\n✗ ${message}`);
  process.exit(1);
}
function run(label, command, args) {
  console.log(`\n→ ${label}`);
  try {
    execFileSync(command, args, { stdio: "inherit" });
  } catch {
    stop(`${label} failed. The message above says why.`);
  }
}

// 1. Only ever touch the local database, because step 3 resets the data.
const env = existsSync(".env.local") ? readFileSync(".env.local", "utf8") : "";
if (!/^NEXT_PUBLIC_SUPABASE_URL=["']?http:\/\/(127\.0\.0\.1|localhost)(:\d+)?["']?\s*$/m.test(env)) {
  stop(".env.local must point at the local database (http://127.0.0.1:54321).");
}
try {
  execFileSync("docker", ["info"], { stdio: "ignore" });
} catch {
  stop("Docker isn't running. Open Docker Desktop, wait for it to start, then try again.");
}
const portFree = await new Promise((resolve) => {
  const probe = createServer();
  probe.once("error", () => resolve(false));
  probe.listen(3000, () => probe.close(() => resolve(true)));
});
if (!portFree) stop("Something is already using port 3000. Stop `npm run dev` first.");

// 2–3. Database and demo data. --prefer-offline uses the copy already on this Mac.
run("Starting the local database", "npx", ["--prefer-offline", "supabase", "start"]);
run("Resetting the demo data", "npm", ["run", "--silent", "seed:users"]);

// 4. The build downloads fonts, so it needs internet once.
if (process.argv.includes("--prepare")) run("Building the site", "npm", ["run", "build"]);
else if (!existsSync(".next/BUILD_ID")) stop("No build found. With internet, run: npm run demo:offline -- --prepare");

console.log("\n✓ Ready: http://localhost:3000  (Control-C to stop)\n");
spawn("npm", ["start"], { stdio: "inherit" }).on("exit", (code) => process.exit(code ?? 0));
