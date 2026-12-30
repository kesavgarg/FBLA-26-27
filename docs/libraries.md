# Libraries, templates and tools

Everything the project depends on, with the exact versions installed and each license. All are free, open-source packages from npm. Exact versions are locked in `package-lock.json`.

## Runtime libraries (shipped with the website)

| Library | Version | What we use it for | License |
|---|---|---|---|
| [Next.js](https://nextjs.org) | 16.4.6 | Web framework: pages, routing, server actions, `proxy.ts` route protection | MIT |
| [React](https://react.dev) + React DOM | 19.3.0 | Building the user interface from components | MIT |
| [@supabase/supabase-js](https://github.com/supabase/supabase-js) | 2.119.2 | Talking to the database and to Supabase Auth (passwords and passkeys) | MIT |
| [@supabase/ssr](https://github.com/supabase/ssr) | 0.12.7 | Keeping the sign-in session in secure cookies on the server | MIT |
| [Zod](https://zod.dev) | 4.6.7 | Input validation schemas (format and sensible values) | MIT |
| [lucide-react](https://lucide.dev) | 1.80.0 | Line icons (cart, shield, stethoscope…) | ISC |
| server-only | 0.0.1 | Stops server-only code (like the admin database key) from ever reaching the browser | MIT |

## Development tools (not shipped)

| Tool | Version | Purpose | License |
|---|---|---|---|
| [TypeScript](https://www.typescriptlang.org) | 5.9.3 | Type checking | Apache-2.0 |
| [Tailwind CSS](https://tailwindcss.com) | 4.3.3 | Styling with design tokens | MIT |
| [Vitest](https://vitest.dev) | 5.1.2 | Unit tests for the business rules | MIT |
| [Playwright](https://playwright.dev) | 1.65.1 | Browser and database tests, screenshots, backup videos | Apache-2.0 |
| [ESLint](https://eslint.org) + eslint-config-next | 9.39.5 / 16.4.6 | Code quality checks | MIT |
| [Prettier](https://prettier.io) | 3.10.1 | Code formatting | MIT |
| [axe-core](https://github.com/dequelabs/axe-core) | 4.14.1 | Accessibility scan of every page (installed with the lint tools) | MPL-2.0 |
| [Supabase CLI](https://supabase.com/docs/guides/cli) | via `npx` | Local database in Docker, migrations | MIT |

## Services

| Service | Purpose |
|---|---|
| [Supabase](https://supabase.com) (free plan) | Hosted Postgres database and authentication |
| [Vercel](https://vercel.com) (free plan) | Hosting; rebuilds the live site on every push to GitHub |
| [GitHub](https://github.com/kesavgarg/FBLA-26-27) | Source code and history; GitHub Actions runs the automatic checks on every push |

## Fonts

| Font | Use | License |
|---|---|---|
| [Inter](https://rsms.me/inter/) | Interface and body text | SIL Open Font License 1.1 |
| [Fraunces](https://fonts.google.com/specimen/Fraunces) | Wordmark and heritage headings | SIL Open Font License 1.1 |

Both are loaded through `next/font` and served from our own site (no request to Google when the site runs).

## Templates

- **No paid or third-party website template was used.** Every page and component was written for this project.
- The project follows the standard Next.js App Router layout (`src/app/…`) and its standard config files (`next.config.ts`, `tsconfig.json`, `eslint.config.mjs`).
- Two visual effects were adapted from components the team supplied (see [attribution.md](attribution.md)): the **Prismatic Liquid Glass** shader and the **Vector Wordmark**.
- Design reference notes (not code) from [awesome-design-md](https://github.com/VoltAgent/awesome-design-md) (MIT) are kept in `design-reference/` with their license.
