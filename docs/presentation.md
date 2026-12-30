# Presentation notes

FBLA Introduction to Programming: 7-minute presentation, then 3 minutes of questions. Up to 3 devices. Plan for poor Wi-Fi.
The click-by-click demo script lives in the app: **Owner → Presenter guide** (`/owner/demo`). This file is the talk around it.

## Before you present

1. Sign in as the owner → **Presenter guide** → **Reset demo data**. Every run starts from the same state.
2. Check that Touch ID passkeys are saved for Margaret, the doctor and the pharmacist on the presentation Mac. Passkeys belong to one website address, so add them on the **same** address you'll present from (live site or `localhost`).
3. Open tabs in this order: Home, Margaret's account, the doctor's inbox, the staff queue, the owner overview.
4. Have the backup ready (see the end of this file).

## 7-minute plan

Hard limit: 7 minutes (FBLA gives a one-minute warning), then 3 minutes of questions. Start a timer when you begin. The times below are when each slide should **start**; the deck's speaker notes carry the same times.

| Clock | Slide | What to say or show |
|---|---|---|
| 0:00 | 1 · Cover | Hook: Goodson Drug has served Cumming since 1959 under the motto "We Serve to Serve Again." Names. |
| 0:20 | 2 · Problem | One line per card: customers, pharmacists, the owner. |
| 0:35 | 3 · Four users | Read the big idea: prescription items stay locked until a doctor approves them. |
| 0:50 | 4 · Live demo | **Three minutes on the website**, following Owner → Presenter guide (each step shows its start time). |
| 3:50 | 5 · User experience | Help assistant (interactive Q&A), navigation, Accessibility menu incl. the big cursor. |
| 4:10 | 6 · Input validation | Format and meaning, checked in three places. |
| 4:25 | 7 · Prescription lock | Database re-checks; two buyers and the last item. |
| 4:45 | 8 · Reports | Dates, grouping, columns, CSV and print. |
| 5:05 | 9 · Data storage | 15 seconds: tables, lists, whole cents. |
| 5:20 | 10 · Code quality | Layers, then `calculateOrderTotals`. |
| 5:45 | 11 · Testing | The four numbers. |
| 6:00 | 12 · Documentation | The four required documents, one card each. |
| 6:20 | 13 · Limits | Limits, what's next, one thing you learned. |
| 6:40 | 14 · Close | Motto line, thank you. Done by **6:50**, 10 seconds to spare. |
| — | 15 · Backup | Rating-sheet map, only if a judge asks. |

**If you're behind:**
- At 2:00 in the demo: skip step 2 (shop search) and step 13 (owner view).
- At 5:05: skip slide 9 (data storage). It's also covered in `docs/source-code.md` if a judge asks.
- The emergency screen and the other alternative demos are for questions, not the 7 minutes.

## Judge questions: honest answers with code to point at

**Why did you design the doctor approval this way?**
A prescription item can only be bought if a doctor approved it for that patient. The check isn't just a hidden button: the database function `place_order` re-checks for an active, unexpired prescription for the same patient before it takes stock (`supabase/migrations/20261126000006_ordering.sql`, `rx_first_fill_ok`). Only `doctor_decide_consult` with "approve" creates a prescription (`…000007_health_workflow.sql`).

**What if the doctor never responds?**
The request stays "Sent" (or "Doctor reviewing") and the customer can see that on their Doctor requests page. Nothing is approved by default; silence never unlocks an item. In this version there are no automatic reminders. A real system would add a time limit that alerts the pharmacist and sends the request to another prescriber. That is listed as future work.

**How do you protect patient information?**
- **Three layers:** role checks in server code (`requireRole`), Row Level Security in Postgres so each customer can read only their own rows, and database functions that re-check the caller's role.
- **Passkeys:** they store only a public key. Fingerprints never leave the device.
- **Secrets:** the service key is used only on the server.
- **Audit log:** every important action is written to it.
- **Tested like an attacker:** `tests/e2e/database-security.spec.ts` calls the database directly the way someone at a browser console could.
- **What would change in a real deployment:** a HIPAA review and business-associate agreements, encryption and retention policies, real prescriber identity checks, and no demo accounts. This project is not HIPAA compliant and says so.

**How does the triage logic work, and how do you know it's safe?**
`src/lib/domain/triage.ts` checks red flags first. Chest pain, trouble breathing, stroke signs, a severe allergic reaction, fainting or swallowing something by accident go straight to the emergency screen (911 / Poison Control) and skip the shop. After that, severity ≥ 7, 7 or more days, or a temperature ≥ 103 °F means "a clinician should look at this". Anything else gets self-care ideas. It never names a prescription medicine or a dose. The server runs triage again, so a changed browser can't skip it. The unit tests cover every outcome and every boundary (`tests/unit/health-rules.test.ts`). It is simplified demo logic, not medical advice. A real version would need clinical review.

**What happens if two customers order the last item at the same time?**
`place_order` locks each product row (`SELECT … FOR UPDATE`) inside one transaction, so the second order waits, then sees the new stock and is refused. Stock can never go below zero, because of a database CHECK constraint. Tested in `tests/e2e/ordering-rules.spec.ts` ("two customers racing for the last 2 thermometers").

**Which part was hardest, and how did you solve it?**
Pick your own true answer. Good candidates:
- Passkeys working both locally and on the live site: each needs its own domain.
- Making one checkout atomic: stock, prescription, allergy, pickup slot and double-click protection all in one database transaction.
- Keeping every page usable at phone width and in Large Text mode.

**Walk us through this function.**
Be ready for `calculateOrderTotals` (`src/lib/domain/pricing.ts`), `triageSymptoms`, `getRefillEligibility` (`refills.ts`), `answerQuestion` (`help.ts`) and `place_order`. `docs/feature-map.md` lists where every feature lives.

**Show us an algorithm you wrote.**
`planWithinBudget` in `src/lib/domain/budget.ts`. When the cart is over the customer's limit, it finds the quantities that fit while keeping as much as possible. Trying every combination would be too slow for a big cart, so it lists every subtotal it could reach, one unit at a time, and picks the largest that fits (dynamic programming). Prescriptions are never removed. A unit test compares it with a slow try-everything version on 150 random carts.

**What happens if the database goes down?**
Visitors see a saved catalog with a clear notice, and ordering is paused, because an old stock count would be wrong. `npm run test:outage` proves it by running the site with a database address that doesn't exist.

## Backup plan

- **No Wi-Fi:** run everything on the laptop. At home, with internet: `npm run demo:offline -- --prepare`. At the venue: open Docker Desktop, then `npm run demo:offline`, then open `http://localhost:3000`. It resets the demo data each time. Practise it once with Wi-Fi turned off. Local passkeys must be added on `localhost` ahead of time.
- **Laptop trouble:** a screen recording of the full demo plus screenshots of each step on a second device. *(To do: record this after the final rehearsal. It does not exist yet.)*
- **Something breaks mid-demo:** Reset demo data from the Presenter guide (takes a few seconds), then continue from the current step.
