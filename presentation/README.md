# Presentation kit

| What | Where | For |
|---|---|---|
| **Website guide** (49 pages) | `Goodson-Website-Guide.pdf` | You: every page, every important button, how it all fits together |
| **Slide deck** (14 slides + 1 backup, rubric-based, timed speaker notes for 7 minutes) | https://claude.ai/artifact/5tv8sEC98w6wLq2hZG6pwp — download it as PowerPoint or PDF from the deck's Share menu | Judges |
| **Documentation** (the four the rating sheet requires, plus the user guide) | `documentation/` | Judges, and the deck's documentation slide |
| **Backup videos** | `backup-videos/` | Play one if the live demo has trouble |

## Backup videos

Recorded on the local production build with fictional demo data. Each has a caption bar and a visible cursor.

| File | Length | Shows |
|---|---|---|
| `00-full-main-demo.mp4` | 2:32 | Steps 1–13 in one video (clips 01–05 joined); fits the 3-minute demo slot |
| `01-customer-symptom-check.mp4` | 0:48 | Passkey sign-in, shop search, symptom check, simulated watch sample, send to doctor |
| `02-doctor-approves.mp4` | 0:30 | Doctor reviews (penicillin allergy shown) and approves Benzonatate |
| `03-customer-checkout.mp4` | 0:27 | Approved item unlocked, cart, pickup time, the velour Place order button |
| `04-staff-fulfills.mp4` | 0:18 | Pharmacist: safety check, Being prepared, Ready for pickup |
| `05-ready-and-owner.mp4` | 0:27 | Customer sees Ready for pickup; owner overview and audit log |
| `06-emergency-screen.mp4` | 0:15 | Red-flag answer → emergency screen |
| `07-allergy-block.mp4` | 0:16 | Aspirin blocked for Margaret; Rx item locked |
| `08-denied-consult.mp4` | 0:55 | Doctor asks a question, Daniel answers, doctor denies |
| `09-invalid-input.mp4` | 0:33 | Too many items, no pickup time, ZIP outside the area |
| `10-reports-and-help.mp4` | 0:29 | Owner report by category, CSV/print; help assistant in English and Spanish |

The Touch ID step uses a virtual passkey (a real fingerprint prompt can't be recorded); on your Mac it shows the real Touch ID prompt.

## Remaking everything (`tools/`)

Run from the project root with the local database and the app running (`npx supabase start`, then `npm run build && npm start`):

| Command | Makes |
|---|---|
| `node --env-file=.env.local presentation/tools/reset.mjs` | Resets the local demo data |
| `node --env-file=.env.local presentation/tools/shots.mjs <dir>/screens` | The guide's annotated screenshots (`NOMARK=1` for clean ones) |
| `node presentation/tools/guide.mjs <dir> presentation/Goodson-Website-Guide.pdf` | The guide PDF (needs `<dir>/jpg` and `<dir>/dims.txt` made from the screenshots) |
| `node presentation/tools/docs.mjs presentation/documentation` | The documentation PDFs |
| `node --env-file=.env.local presentation/tools/record.mjs presentation/backup-videos` | The backup videos (needs ffmpeg) |
| `node --env-file=.env.local presentation/tools/audit.mjs` | Accessibility + layout audit of every page |

The deck's source files are in `deck-source/` (the live deck is the link above).
