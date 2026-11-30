# Attribution and credits

Every outside resource used in this project, and how it was used. Libraries and their licenses are listed separately in [libraries.md](libraries.md).

## About this project

Independent student project for the FBLA Introduction to Programming event, 2026–27. **Goodson Drug Co. (116 W. Maple St., Cumming, GA) does not use, sponsor or endorse this software.** All patients, doctors, prescriptions, products and prices are fictional.

## Business facts

| Fact used | Source |
|---|---|
| Founded 1959; "We Serve to Serve Again" motto | Forsyth County News, "Goodson Drugs in downtown Cumming will celebrate 60 years in July"; MapQuest business listing |
| Address, hours (closed Sundays) | Public business and pharmacy directory listings |
| 2024 fire and December 2025 reopening | Forsyth County News coverage |

These were gathered from public reporting through the project's research guide and were **not confirmed with the business**. Facts about a real business can change.

## Logos, photos and images

- **No Goodson Drug Co. logos or photographs are used anywhere.** The "G" tile mark is an original design for this project.
- Product pictures are drawn in code (`src/components/shop/product-visual.tsx`), so there are no stock photos to license.
- Icons: [Lucide](https://lucide.dev) (ISC license).

## Visual effects (adapted)

| Effect | Original | How we changed it | File |
|---|---|---|---|
| Prismatic Liquid Glass | Generated with [Shader Studio](https://shaderstudio.com), supplied by the team | Made decorative-only, respects Reduce Motion, falls back to plain CSS without WebGL | `src/components/effects/liquid-glass.tsx` |
| Vector Wordmark | By Originkit, supplied by the team | Sizes to its container so it works on phones, decorative-only (the real heading is normal text), respects Reduce Motion, pauses when the tab is hidden | `src/components/effects/vector-wordmark.tsx` |
| Velour Bolster | By Originkit, supplied by the team | Used only as checkout's "Place order" button; the checkout form still does the submitting; a plain button replaces it while the order is placing and in Reduce Motion mode; draws its label in the site's own Inter font (no Google Fonts request) | `src/components/effects/velour-bolster.tsx`, `src/components/shop/place-order-button.tsx` |
| Big cursor | Inspired by "User Cursor" by Originkit (supplied by the team; our own code) | A large arrow whose tip never lags, plus a spring-follow name tag read from the accessible name; off for touch screens; Reduce Motion turns the spring off | `src/components/layout/big-cursor.tsx` |

Each file credits the original in its header comment.

## Design references and review rules

- [awesome-design-md](https://github.com/VoltAgent/awesome-design-md) (MIT): Apple, Stripe, Supabase and Claude design notes used as references. Kept in `design-reference/` with the license file.
- [tasteskill](https://www.tasteskill.dev/): design review rules (plain copy, one design system, readable type).
- Vercel [web-design-guidelines](https://github.com/vercel-labs/agent-skills): interface review checklist (accessibility, forms, focus).
- [image-to-code](https://github.com/Leonxlnx/imagegen-skills): used with the team's own template screenshots as the visual reference.

## Health and safety information

- Emergency numbers shown in the app: 911 and Poison Control (1-800-222-1222, America's Poison Centers).
- Triage rules, allergy classes and drug interaction rules are **simplified demo logic written for this project**, not medical guidance.
- Georgia sales tax treatment (prescription drugs exempt, other items taxable) is general information; the 7% rate is an owner setting and should be confirmed with the Georgia Department of Revenue.

## Competition guidelines

- FBLA 2026–27 Introduction to Programming guidelines and rating sheet (National FBLA, updated August 2026).

## Development assistance

Built with help from an AI coding assistant (Claude Code by Anthropic). The student team directed the work, reviewed the code and can explain every part of it. Check your state's FBLA rules on AI use for this event.
