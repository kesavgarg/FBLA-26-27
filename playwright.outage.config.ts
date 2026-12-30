import { defineConfig, devices } from "@playwright/test";

/**
 * Outage tests: the real site, built with a database address that does not
 * exist, to prove visitors still get useful pages. Needs no database, so it
 * also runs in GitHub Actions.   npm run test:outage
 */
const env = {
  NEXT_PUBLIC_SUPABASE_URL: "http://database-is-down.invalid",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "placeholder",
  SUPABASE_SERVICE_ROLE_KEY: "placeholder",
  NEXT_DIST_DIR: ".next-outage",
};

export default defineConfig({
  testDir: "tests/outage",
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: "list",
  use: { baseURL: "http://localhost:3100", ...devices["Desktop Chrome"] },
  webServer: {
    command: "npx next build && npx next start -p 3100",
    url: "http://localhost:3100/help",
    timeout: 240_000,
    env,
  },
});
