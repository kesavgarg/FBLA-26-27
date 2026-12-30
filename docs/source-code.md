# Source code

All source code is public on GitHub: **https://github.com/kesavgarg/FBLA-26-27**

Written in TypeScript (website and tests) and SQL (database). About 32,600 lines across 236 files (including about 1,700 lines of the adapted Velour Bolster effect and the 674-line saved catalog, credited in attribution.md).

| Folder | Files | Lines | What's in it |
|---|---|---|---|
| `src/app/` | 57 | 5,229 | One folder per page; the URL matches the folder (`src/app/checkout/page.tsx` is `/checkout`) |
| `src/components/` | 71 | 11,402 | Reusable screen pieces: buttons, cards, cart rows, the symptom-check wizard, charts |
| `src/lib/` | 72 | 10,845 | Business rules, validation, server actions, database reads, English/Spanish text |
| `supabase/migrations/` | 9 | 2,637 | Database tables, security rules and functions (SQL) |
| `tests/` | 26 | 2,426 | 119 unit tests, 66 browser/database tests and 7 no-database tests |

## How the code is organized

Each layer has one job, so every part is easy to find and explain:

1. **Pages** (`src/app/…/page.tsx`) load data and lay out the screen.
2. **Components** (`src/components/`) are the reusable building blocks of each screen.
3. **Server actions** (`src/lib/actions/`) handle form submissions in a fixed order: check the user's role → validate the input → apply the business rules → write to the database.
4. **Business rules** (`src/lib/domain/`) are pure functions with no database access, so they're easy to test:

| File | Key function | What it decides |
|---|---|---|
| `pricing.ts` | `calculateOrderTotals` | Subtotal, tax (non-prescription items only), delivery fee, total, all in whole cents |
| `triage.ts` | `triageSymptoms` | Emergency, see a clinician, or self-care |
| `safety.ts` | `findAllergyConflict`, `findInteractions` | Allergy and interaction warnings |
| `refills.ts` | `getRefillEligibility` | Whether a prescription can be refilled, and why not |
| `inventory.ts` | `getStockStatus` | In stock, low, or sold out |
| `budget.ts` | `checkBudget`, `planWithinBudget` | Whether the cart is over the spending limit, and the smallest change that fits |
| `search.ts` | `suggestSearch` | The closest correct spelling for a search |
| `reorder.ts` | `planReorder` | What a past order can put back in the cart, and why some items can't |
| `restock.ts` | `forecastRestock` | Days of stock left and how many to order |
| `outage.ts` | `isOutage` | Whether an error means the database can't be reached |
| `workflow.ts` | `nextOrderStatus` | The only allowed next step for an order |
| `analytics.ts` | `computeDashboard`, `buildReport`, `toCsv` | Owner analytics and reports |
| `help.ts` | `answerQuestion` | The help assistant's answer |

5. **Validation** (`src/lib/validation/`) uses Zod schemas to check format (syntax) and sense (semantics).
6. **Database functions** (`supabase/migrations/`) do multi-step changes in one transaction. For example, `place_order` locks the stock, checks the prescription, allergies and pickup slot, and either does everything or nothing.

## Comments and naming

- Files open with a comment explaining their purpose, and business rules explain the "why" next to the code.
- Most exported functions (291 of 341) have a comment directly above saying what they do.
- Names say what things are: `requireRole`, `calculateOrderTotals`, `cancel_my_order`.
- Money is stored as whole cents (`price_cents`) to avoid rounding errors.

## Where each feature lives

[feature-map.md](feature-map.md) lists every feature with its files and functions.

## Running it

See the [README](../README.md): `npm install` → `npx supabase start` → `npm run seed:users` → `npm run dev`.
