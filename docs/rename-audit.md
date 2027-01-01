# Rename audit

Phase A only. Nothing in the live product was renamed.

Prompt 37 is not in this repository. The planned satellite mode name is Hyperion, from the Prompt 38 table.

`src/copy/brand.ts` and `src/brand/mark.tsx` now hold the planned name and mark. The live screens still read the old strings.

## Counts

Case-insensitive `bastion` matches, excluding `node_modules`, `.next`, and `package-lock.json`: **973** lines in **133** files.

| Kind | Lines |
|---|---|
| style selector | 421 |
| UI string | 253 |
| doc | 214 |
| test | 26 |
| comment | 15 |
| code identifier | 13 |
| asset | 12 |
| route | 10 |
| storage key | 8 |
| package name | 1 |

## Passkeys and domain

- Passkey relying party ID is `BX_RP_ID`, or the hostname of `BX_ORIGIN`. Default origin is `http://localhost:3000`.
- The relying party display name is `BX_RP_NAME`, default `Bastion`.
- Do not change `rpId` in this prompt. If the domain changes, existing passkeys stop working.
- Mail sender default is `Bastion <security@bastionsimulation.com>`. Changing the sender or domain talks to mail and passkey setup. Ask before changing it.
- No `BASTION_*` environment variables were found. The app reads `BX_*` names.
- No service worker cache was found.
- Storage keys that must be migrated in Phase C: `bastion.sound.v1`, `bastion.runs.v1`, `bastion.cic.v2`, `bastion.console-mode.v1`, `bastion.prefs.v1`, `bastion.dashboard.view.v1`, `bastion.dashboard.globe.v1`.

## Questions for the owner

1. Confirm the product name is Seldon for the whole product, not only the simulation engine.
2. Confirm the satellite mode name is Hyperion. Prompt 37 is not in the repository.
3. Confirm passkey `rpId` stays unchanged.
4. Confirm the support address. Phase A used `support@example.invalid` as a placeholder.

## Every match

| File | Line | Kind | Text | Plan |
|---|---|---|---|---|
| public/bastion-mark.svg | 1 | asset | <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="Bastion"> | Phase B and C: replace the mark and favicon set. Do not change the live mark in Phase A. |
| public/logo.svg | 1 | asset | <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 168 40" fill="none" role="img" aria-label="Bastion"> | Phase B and C: replace the mark and favicon set. Do not change the live mark in Phase A. |
| public/logo.svg | 10 | asset | >BASTION</text> | Phase B and C: replace the mark and favicon set. Do not change the live mark in Phase A. |
| scripts/account-privacy-check.ts | 88 | test | eq(Object.keys(files).sort(), ["README.txt", "audit-history.csv", "bastion-export.json", "profile.csv", "run-manifests.csv", "saved-scenario | Phase C: update the check after the product string changes. |
| scripts/account-privacy-check.ts | 89 | test | const doc = JSON.parse(strFromU8(files["bastion-export.json"])); | Phase C: update the check after the product string changes. |
| scripts/account-privacy-check.ts | 193 | test | await run("BASTION account - data and privacy checks (phase 5)"); | Phase C: update the check after the product string changes. |
| scripts/gibs-capabilities-snapshot.ts | 12 | test | headers: { "User-Agent": "Bastion/0.1 (+https://bastionsimulation.com; security@bastionsimulation.com)" }, | Phase C: update the check after the product string changes. |
| tools/metrics/friction.ts | 33 | test | { id: "sign-in-submit", name: "Sign in with a password", kind: "authenticated", measured: false, reason: "No seeded account is configured. S | Phase C: update the check after the product string changes. |
| tools/metrics/friction.ts | 51 | test | export async function friction(base = process.env.BASTION_METRICS_URL ?? "http://127.0.0.1:3000"): Promise<{ journeys: Journey[]; reachable: | Phase C: update the check after the product string changes. |
| scripts/build-hospitals.mjs | 3 | test | * Build a performant global hospital point sample for Bastion map clustering. | Phase C: update the check after the product string changes. |
| scripts/build-hospitals.mjs | 231 | test | source: "bastion-curated-sample", | Phase C: update the check after the product string changes. |
| scripts/build-hospitals.mjs | 241 | test | name: "bastion-global-hospitals-sample", | Phase C: update the check after the product string changes. |
| scripts/build-hospitals.mjs | 248 | test | "Synthetic metro-anchored sample for Bastion preparedness UI. Aligns conceptually with Global Healthsites Mapping Project / OSM hospital ame | Phase C: update the check after the product string changes. |
| scripts/account-identity-check.ts | 310 | test | await run("BASTION account - identity checks (phases 1 and 2)"); | Phase C: update the check after the product string changes. |
| scripts/mail-format-check.ts | 15 | test | check(mail.subject === "Activate your Bastion account", `subject: ${mail.subject}`); | Phase C: update the check after the product string changes. |
| scripts/mail-format-check.ts | 22 | test | check(!!mail.html && mail.html.includes("cid:bastion-mark.png"), "missing the mark"); | Phase C: update the check after the product string changes. |
| scripts/mail-format-check.ts | 31 | test | from: "Bastion <security@bastionsimulation.com>", | Phase C: update the check after the product string changes. |
| scripts/mail-format-check.ts | 39 | test | check(mime.includes("Content-ID: <bastion-mark.png>"), "mime is missing the inline mark"); | Phase C: update the check after the product string changes. |
| scripts/mail-format-check.ts | 41 | test | const data = smtpData("Bastion <security@bastionsimulation.com>", "ada@institute.eu", mail.subject, "Hello\n.\nThere"); | Phase C: update the check after the product string changes. |
| scripts/mail-format-check.ts | 42 | test | check(data.startsWith("From: Bastion <security@bastionsimulation.com>\r\n"), "from header"); | Phase C: update the check after the product string changes. |
| scripts/account-mfa-check.ts | 86 | test | assert(begin.uri.startsWith("otpauth://totp/Bastion:") && begin.uri.includes("algorithm=SHA1") && begin.uri.includes("digits=6") && begin.ur | Phase C: update the check after the product string changes. |
| scripts/account-mfa-check.ts | 318 | test | await run("BASTION account - MFA, step-up and session control checks (phase 3)"); | Phase C: update the check after the product string changes. |
| scripts/build-geo.mjs | 27 | test | const CACHE = process.env.NE_CACHE \|\| path.join(os.tmpdir(), "bastion-ne"); | Phase C: update the check after the product string changes. |
| scripts/camera-lab-browser.mjs | 4 | test | * at BASTION_STATE (default /tmp/pw/bastion-state.json). | Phase C: update the check after the product string changes. |
| scripts/camera-lab-browser.mjs | 26 | test | storageState: "/tmp/pw/bastion-state.json", | Phase C: update the check after the product string changes. |
| scripts/camera-lab-browser.mjs | 260 | test | await consolePage.evaluate(() => document.querySelector(".bastion-brief-btn.is-primary")?.click()); | Phase C: update the check after the product string changes. |
| scripts/camera-lab-browser.mjs | 325 | test | await p.evaluate(() => document.querySelector(".bastion-brief-btn.is-primary")?.click()); | Phase C: update the check after the product string changes. |
| scripts/camera-lab-browser.mjs | 328 | test | const nav = document.querySelector(".bastion-nav"); | Phase C: update the check after the product string changes. |
| package.json | 2 | package name | "name": "bastion", | Phase C: rename only after the audit is accepted. |
| README.md | 1 | doc | # Bastion | Phase C: update product docs. Keep this audit as the allow-list. |
| README.md | 5 | doc | **Live:** [bastionsimulationplatform.vercel.app](https://bastionsimulationplatform.vercel.app) | Phase C: update product docs. Keep this audit as the allow-list. |
| README.md | 8 | doc | <img src="docs/brand/bastion-lockup-dark.png" alt="Bastion" width="420"> | Phase C: update product docs. Keep this audit as the allow-list. |
| README.md | 11 | doc | This repository is Bastion only. It is the record of the product: the simulator, the site, the mark, and the pictures. | Phase C: update product docs. Keep this audit as the allow-list. |
| README.md | 17 | doc | <td width="50%"><img src="docs/showcase/bastion-01.jpg" alt="Cover: rehearse the outbreak before it happens"></td> | Phase C: update product docs. Keep this audit as the allow-list. |
| README.md | 18 | doc | <td width="50%"><img src="docs/showcase/bastion-02.jpg" alt="A live picture of how it spreads"></td> | Phase C: update product docs. Keep this audit as the allow-list. |
| README.md | 21 | doc | <td><img src="docs/showcase/bastion-03.jpg" alt="From the globe to the street"></td> | Phase C: update product docs. Keep this audit as the allow-list. |
| README.md | 22 | doc | <td><img src="docs/showcase/bastion-04.jpg" alt="Hospital capacity under stress"></td> | Phase C: update product docs. Keep this audit as the allow-list. |
| README.md | 26 | doc | <img src="docs/showcase/bastion-05.jpg" alt="Change a policy lever and watch the curve move" width="50%"> | Phase C: update product docs. Keep this audit as the allow-list. |
| README.md | 28 | doc | The same set as a PDF: [docs/showcase/bastion-showcase.pdf](docs/showcase/bastion-showcase.pdf). | Phase C: update product docs. Keep this audit as the allow-list. |
| README.md | 49 | doc | Open the console at [/console](https://bastionsimulationplatform.vercel.app/console). The landing page is [/](https://bastionsimulationplatf | Phase C: update product docs. Keep this audit as the allow-list. |
| README.md | 54 | doc | <img src="docs/brand/bastion-mark-transparent.png" alt="Bastion battlement mark" width="96"> | Phase C: update product docs. Keep this audit as the allow-list. |
| README.md | 55 | doc | <img src="docs/brand/bastion-logo-square.png" alt="Bastion square mark" width="96"> | Phase C: update product docs. Keep this audit as the allow-list. |
| README.md | 58 | doc | A battlement. Three merlons on a base, teal, no extra strokes, so it still reads at the size of a browser tab. Source files are `public/bast | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/bastion-prompt-23.md | 1 | doc | # BASTION - Build Prompt 23: Neural View Options, Open-World NPC Life, and Glitch Fixes (tabs, zoom, movement) | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/bastion-prompt-23.md | 58 | doc | Goal: a city that feels alive and unscripted, in the spirit of modern open-world games where ambient people have routines, notice the world, | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/bastion-prompt-23.md | 106 | doc | **In-app tabs and panels (switching inside BASTION):** | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/bastion-prompt-23.md | 157 | doc | After each phase report: findings fixed (ID, evidence, proof), findings still open with reasons, before/after numbers, tests added, the dete | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/bastion-prompt-19.md | 1 | doc | # BASTION - Build Prompt 19: Total Efficiency and Zero-Friction Pass (whole system) | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/bastion-prompt-19.md | 7 | doc | You are the performance and flow engineer for BASTION. The ambition is simple: the software should cost the user as little time, effort and  | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/bastion-prompt-19.md | 89 | doc | ## 7. ZERO-FRICTION FLOWS (for the people using BASTION) | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/PLAN-08.md | 4 | doc | Source: `Bastion_Command_Dashboard.pdf` (interface specification, 10 pages, 9 states). | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/bastion-prompt-17.md | 1 | doc | # BASTION - Build Prompt 17: Neural View (live simulation performance network) | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/bastion-prompt-17.md | 3 | doc | Paste everything below the line into your builder (Grok Build). Save it in the repo as docs/bastion-prompt-17.md and let the agent read it f | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/bastion-prompt-17.md | 7 | doc | You are extending BASTION, an outbreak-response wargame (dark ops-room UI, 3D globe, hologram city view, population dots, heatmap, one camer | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/bastion-prompt-17.md | 54 | doc | - Pan, zoom toward the cursor (logarithmic), orbit. Fit-to-screen with F. Uses the same gesture layer and motion tokens as the rest of BASTI | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/bastion-prompt-26.md | 1 | doc | # BASTION - Build Prompt 26: Two Modes in One App (Water Satellite Imagery + Simulation with 3D Buildings) | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/bastion-prompt-26.md | 3 | doc | Paste everything below the line into your builder (Grok Build or Cursor, plan mode). This supersedes the "separate product" idea of Prompt 2 | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/bastion-prompt-26.md | 5 | doc | Reference images (save into `docs/reference/` first): `bastion-current.png` (the existing BASTION map screen), and a desktop screenshot of t | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/bastion-prompt-26.md | 9 | doc | You are the lead engineer for BASTION. Add two modes that share the same map, camera, timeline and region: | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/bastion-prompt-26.md | 13 | doc | All content is illustrative. BASTION never claims to predict real outbreaks and never gives medical advice. Responder-side scope only (Promp | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/bastion-prompt-26.md | 25 | doc | ## 1. WHAT STAYS THE SAME (from `bastion-current.png`) | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/bastion-prompt-26.md | 26 | doc | Top bar (BASTION wordmark, clock and Pause, speed, search, LAYERS VIEW REGIONS HOSPITALS POLICY, BRIEFING, SCENARIOS, SETTINGS, KEYS), left  | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/bastion-prompt-26.md | 131 | doc | - **Side-by-side visual test:** the new Satellite mode next to `satellite-mode-mock.png`, and Simulation mode next to `bastion-current.png`, | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/bastion-prompt-26.md | 142 | doc | A. **Shell and switch.** Mode switch, per-mode panel skeletons, shared camera and selection, phone layout, empty states. BASTION behaviour u | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/ORIGIN_HOSTING.md | 8 | doc | \| **B** \| Bastion — Pandemic Preparedness (civilian) \| `stellar-1/stellar-strategic-forces` \| **New** project only \| | Phase C: update product docs. Keep this audit as the allow-list. |
| tools/prompt-23/tabs/app.ts | 2 | test | * Prompt 23, Phase 0, tabs audit: BASTION-specific helpers (sign-in, console start, reports). | Phase C: update the check after the product string changes. |
| docs/PATTERN_INHERITANCE.md | 10 | doc | 4. **Maritime console chrome**: `stellar-console-header` (CSS class retained for parity) · left `osiris-layer-rail` + Bastion `PathogenTable | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/PATTERN_INHERITANCE.md | 16 | doc | **Bastion** product: SEIR epidemic state, pathogen catalog, hospitals (global sample + surge), MCM logistics, WHO-aligned context, policy dr | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/bastion-prompt-04.md | 1 | doc | You are extending BASTION, an existing outbreak-response wargame (dark ops-room UI, 3D globe, hologram city view). Status today: the populat | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/bastion-prompt-04.md | 93 | doc | Reference: a dark navigation map with a muted charcoal base, thin low-contrast street lines, barely tinted parks and water, and only a few w | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/SCOPE_STRATEGIC_FORCES.md | 1 | doc | # Scope — Bastion Pandemic Preparedness (Environment B) | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/SCOPE_STRATEGIC_FORCES.md | 4 | doc | **Product name:** Bastion | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/brand/ideas/03-water-shield.svg | 1 | asset | <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="Bastion water shield idea"> | Phase B and C: replace the mark and favicon set. Do not change the live mark in Phase A. |
| docs/brand/ideas/02-radar-wall.svg | 1 | asset | <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="Bastion radar wall idea"> | Phase B and C: replace the mark and favicon set. Do not change the live mark in Phase A. |
| docs/brand/ideas/README.md | 3 | asset | These are unused concepts. The live product still uses the current battlement mark in `public/bastion-mark.svg`. | Phase B and C: replace the mark and favicon set. Do not change the live mark in Phase A. |
| docs/brand/ideas/01-dot-wall.svg | 1 | asset | <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="Bastion dot wall idea"> | Phase B and C: replace the mark and favicon set. Do not change the live mark in Phase A. |
| docs/brand/ideas/04-quiet-merlon.svg | 1 | asset | <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="Bastion quiet merlon idea"> | Phase B and C: replace the mark and favicon set. Do not change the live mark in Phase A. |
| docs/_audit_notes.md | 1 | doc | # BASTION repository audit notes | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/_audit_notes.md | 6 | doc | Repository: `https://github.com/jongurakuqi/bastion` | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/_audit_notes.md | 7 | doc | Package name / version: `bastion` / `0.1.0` (`package.json`). | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/_audit_notes.md | 18 | doc | bastion/ | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/_audit_notes.md | 20 | doc | README.md                     Current Bastion product readme | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/_audit_notes.md | 40 | doc | \| Package \| One npm package, `bastion` 0.1.0 \| `package.json` \| | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/_audit_notes.md | 54 | doc | \| Landing UI \| Bastion landing page \| `src/app/page.tsx` \| | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/_audit_notes.md | 56 | doc | \| Brand \| Mark, logo, brand constants \| `src/components/BastionMark.tsx`, `src/components/BastionLogo.tsx`, `src/lib/brand.ts` \| | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/_audit_notes.md | 62 | doc | \| `/` \| `src/app/page.tsx` \| Bastion landing page \| | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/_audit_notes.md | 71 | doc | The Bastion landing page links only to `/` and `/console` (`src/app/page.tsx`). AAPEI routes are still compiled. `SiteHeader` logo points at | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/_audit_notes.md | 77 | doc | - Brand components: 2 (`BastionMark.tsx`, `BastionLogo.tsx`) | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/_audit_notes.md | 135 | doc | - Sole author in `git shortlog`: Jon Gurakuqi (19 commits). Several Bastion-era commit bodies also carry `Co-authored-by: Cursor <cursoragen | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/_audit_notes.md | 138 | doc | - Latest commit: `e1b5f83`, 1 November 2026, 10:54:50 +0100, "Document Bastion with the showcase pictures and the battlement mark." | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/_audit_notes.md | 177 | doc | \| `522c622` \| 2026-08-22 \| Rebrand Environment B as Bastion and add WHO pathogen, hospital, and map layers. \| | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/_audit_notes.md | 178 | doc | \| `862b060` \| 2026-10-05 \| Add city focus drills and make the Bastion sim incremental. \| | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/_audit_notes.md | 179 | doc | \| `202b475` \| 2026-10-31 \| Bastion landing page, brand kit, and LinkedIn showcase export \| | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/_audit_notes.md | 180 | doc | \| `e1b5f83` \| 2026-11-01 \| Document Bastion with the showcase pictures and the battlement mark. \| | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/_audit_notes.md | 186 | doc | 3. **22 August 2026 - Bastion begins.** `7b92b71` deleted `src/lib/wargame/` and `src/components/wargame/` and added the preparedness simula | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/_audit_notes.md | 190 | doc | Bastion-era commits on `main`: 6 (`7b92b71` through `e1b5f83`). | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/_audit_notes.md | 494 | doc | Landing page (`src/app/page.tsx`): hero, four feature cards (Spread, Capacity, Policy, Cities), three-step start list, desktop-oriented cons | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/_audit_notes.md | 585 | doc | `docs/SCOPE_STRATEGIC_FORCES.md` and `README.md` state that Bastion is a civilian preparedness simulator, not for weapons, attack planning,  | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/BASTION_DOSSIER.md | 1 | doc | # BASTION dossier | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/BASTION_DOSSIER.md | 7 | doc | Package: `bastion` version `0.1.0` [package.json]. | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/BASTION_DOSSIER.md | 17 | doc | Bastion is a browser pandemic-preparedness console. A user opens a dark MapLibre globe, watches an educational SEIR-lite outbreak in eight m | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/BASTION_DOSSIER.md | 19 | doc | The landing page says: "Bastion is a pandemic preparedness simulator. Model spread, stress-test hospitals, and try policy levers on a live 3 | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/BASTION_DOSSIER.md | 488 | doc | Landing get-started steps: "Open Bastion in a desktop browser." "Pick a pathogen and a scenario." "Press Run stress drill and watch the syst | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/BASTION_DOSSIER.md | 519 | doc | \| Synthetic hospital sample \| clustered map layer \| metadata attribution: "Synthetic metro-anchored sample for Bastion preparedness UI. A | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/BASTION_DOSSIER.md | 543 | doc | \| Live model or API for Bastion answers \| NOT FOUND \| \| NOT FOUND \| | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/BASTION_DOSSIER.md | 546 | doc | \| Marketing showcase PDF \| docs/showcase/bastion-showcase.pdf exists. Export script writes JPG slides and a PDF \| [docs/showcase/bastion- | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/BASTION_DOSSIER.md | 551 | doc | \| Mobile layout \| landing page hides launch controls with desktopOnly and tells the user to open Bastion on a desktop. Preparedness compon | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/BASTION_DOSSIER.md | 687 | doc | Latest commit: e1b5f83, 2026-11-01, "Document Bastion with the showcase pictures and the battlement mark." [git] | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/BASTION_DOSSIER.md | 695 | doc | \| Aug 2026 \| 9 \| Pivot to ICBM wargame; hosting split docs; replace ICBM with preparedness simulator; Bastion rebrand; pathogen, hospital | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/BASTION_DOSSIER.md | 713 | doc | \| 2026-08-22 \| 522c622 \| Environment B rebranded as Bastion; WHO, pathogen, hospital, and map layers added \| [git] \| | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/BASTION_DOSSIER.md | 718 | doc | Bastion-era commits on main: 6, from 7b92b71 through e1b5f83. [git] | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/BASTION_DOSSIER.md | 756 | doc | \| Brand mark \| [src/components/BastionMark.tsx : BastionMark] \| | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/BASTION_DOSSIER.md | 897 | doc | Existing committed pictures, not new screenshots: docs/showcase/bastion-01.jpg through bastion-05.jpg, marketing/shots/global.jpg, city.jpg, | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/prompt-21-phase-0/under-44.json | 114 | doc | "label": "Bastion home", | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/prompt-21-phase-0/under-44.json | 2264 | doc | "label": "Bastion home", | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/prompt-21-phase-0/measure.json | 39 | doc | "label": "Bastion home", | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/prompt-21-phase-0/measure.json | 1168 | doc | "label": "Bastion home", | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/prompt-21-phase-0/measure.json | 1757 | doc | "label": "Bastion home", | Phase C: update product docs. Keep this audit as the allow-list. |
| public/data/hospitals.geojson | 1 | asset | {"type":"FeatureCollection","name":"bastion-global-hospitals-sample","metadata":{"generated":"2026-08-22","count":3872,"description":"Best-e | Phase B and C: replace the mark and favicon set. Do not change the live mark in Phase A. |
| docs/prompt-21-phase-0/rerun.json | 144 | doc | "label": "Bastion home", | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/prompt-21-phase-0/rerun.json | 2294 | doc | "label": "Bastion home", | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/prompt-21-phase-0/rerun.json | 4457 | doc | "active": "try{var t=localStorage.getItem(\"bx.theme\");if(t===\"light\"\|\|t===\"dark\")document.documentElement.setAttribute(\"data-theme\ | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/prompt-21-phase-0/rerun.json | 4905 | doc | "text": "Buildings and roads © OpenStreetMap contributors via OpenFreeMap. Dots are people on the sidewalk. Green is well. Red has it.\n\nPE | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/prompt-21-phase-0/user-test-kit.md | 7 | doc | - 5 people who have not built BASTION. | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/prompt-21-phase-0/audit.json | 28 | doc | "label": "Bastion home", | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/prompt-21-phase-0/audit.json | 110 | doc | "label": "Bastion home", | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/prompt-21-phase-0/audit.json | 241 | doc | "label": "Bastion home", | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/prompt-21-phase-0/audit.json | 323 | doc | "label": "Bastion home", | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/prompt-21-phase-0/audit.json | 470 | doc | "label": "Bastion home", | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/prompt-21-phase-0/audit.json | 1103 | doc | "label": "Bastion home", | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/prompt-21-phase-0/audit.json | 1185 | doc | "label": "Bastion home", | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/prompt-21-phase-0/audit.json | 1309 | doc | "label": "Bastion home", | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/prompt-21-phase-0/audit.json | 1391 | doc | "label": "Bastion home", | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/prompt-21-phase-0/audit.json | 1539 | doc | "label": "Bastion home", | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/prompt-21-phase-0/audit.json | 1737 | doc | "label": "Bastion home", | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/PLAN-07.md | 4 | doc | Sources: `Bastion _ Account Settings.pdf` (build prompt 07), `Bastion_Account_Settings.pdf` (interface specification, 11 screens). | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/PLAN-07.md | 15 | doc | \| Hosting \| Vercel project `bastionsimulationplatform`. All 10 routes are prerendered static. No function region is set, so any function a | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/PLAN-07.md | 16 | doc | \| Domain \| `bastionsimulationplatform.vercel.app` only \| | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/PLAN-07.md | 18 | doc | \| Secrets \| `.env.local` holds two keys from the earlier maritime product (`AISSTREAM_API_KEY`, `AIS_PROVIDER`), unused by Bastion. `.env* | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/PLAN-07.md | 148 | doc | From `Bastion_Account_Settings.pdf`. Each row is a screen to build and a browser test to write. | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/PLAN-07.md | 165 | doc | The reference layout the prompt mentions was not among the supplied files. I will build from the eleven Bastion screens above, which already | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/PLAN-07.md | 177 | doc | 7. `bastion.prefs.v1` in `localStorage` stays as it is; prompt 09 moves it into the user state service. | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/DUAL_ENVIRONMENT.md | 15 | doc | │  ENVIRONMENT B — Bastion            │ | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/DUAL_ENVIRONMENT.md | 39 | doc | **Product (B):** Bastion — Pandemic Preparedness Console | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/PLAN-14.md | 4 | doc | Source: bastion-prompt-14-interaction-feel.md. Audit date: 29 November 2026. | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/automation/GUARDRAILS.md | 5 | doc | Repository: `github.com/jongurakuqi/bastion` (git remote `github`). Never push to `origin-maritime` or `origin-icbm`. | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/automation/prompts/04-performance.md | 5 | doc | Repository: github.com/jongurakuqi/bastion. Never push to origin-maritime or origin-icbm. | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/automation/prompts/02-pattern-curator.md | 5 | doc | Repository: github.com/jongurakuqi/bastion. Never push to origin-maritime or origin-icbm. | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/automation/prompts/02-pattern-curator.md | 7 | doc | You keep Bastion's NPC behaviour varied, believable and logical. | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/automation/prompts/01-nightly-friction.md | 5 | doc | Repository: github.com/jongurakuqi/bastion. Never push to origin-maritime or origin-icbm. | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/automation/prompts/01-nightly-friction.md | 7 | doc | You improve Bastion's user experience one measurable step at a time. | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/automation/prompts/03-debug.md | 5 | doc | Repository: github.com/jongurakuqi/bastion. Never push to origin-maritime or origin-icbm. | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/automation/prompts/03-debug.md | 7 | doc | You make Bastion more reliable every day. | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/ROADMAP.md | 1 | doc | # Bastion roadmap - Prompts 06 to 09 | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/ROADMAP.md | 13 | doc | \| `Bastion _ Account Settings.pdf` \| Build prompt 07: account security baseline \| [PLAN-07.md](./PLAN-07.md) \| | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/ROADMAP.md | 14 | doc | \| `Bastion_Account_Settings.pdf` \| Interface specification for prompt 07, 11 screens, dark and light \| [PLAN-07.md](./PLAN-07.md) section | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/ROADMAP.md | 15 | doc | \| `Bastion_Command_Dashboard.pdf` \| Interface specification for the entry screen, 9 states \| [PLAN-08.md](./PLAN-08.md) \| | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/ROADMAP.md | 16 | doc | \| `Frictionless_Auth_Bastion.pdf` \| Build prompt 09: frictionless identity. Image-only PDF, read from rendered pages \| [PLAN-09.md](./PLA | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/ROADMAP.md | 17 | doc | \| `Bastion_Screenshots_Jon_Gurakuqi.pdf` \| 13 screenshots of the console as it runs today. Used as evidence of current behaviour, mainly f | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/ROADMAP.md | 35 | doc | \| Persistence \| One `localStorage` key, `bastion.prefs.v1` (`src/lib/ui/prefs.ts`) \| | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/ROADMAP.md | 36 | doc | \| Hosting \| Vercel project `bastionsimulationplatform`, static output, no region pinned, `vercel.app` subdomain only \| | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/ROADMAP.md | 50 | doc | 7. **`.cursor/rules/bastion.mdc` still names prompt 04 as the source of truth** and says to work one workstream at a time, with WS5 unfinish | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/ROADMAP.md | 57 | doc | \| D2 \| Supply prompt 05 and prompt 08, or confirm they should be reconstructed \| I cannot plan against text I have not seen \| Add both t | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/audit/prompt-23/tabs.md | 14 | doc | database (`BX_DATA_DIR=/tmp/bastion-p23-data`). The account has no run history. | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/PLAN-12.md | 20 | doc | \| Runs \| Browser only. `src/lib/runs/store.ts` stores `bastion.runs.v1` in `localStorage`: scenario, seed, day, finished. The server has n | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/PLAN-12.md | 214 | doc | - A transparency note whose size follows the company's actual size. That size is not in the repository. Decision D9. Until you state it, the | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/PLAN-11.md | 9 | doc | This plan prepares the repository so a cloud agent can improve Bastion every day, safely, measurably and reversibly. It does not start that  | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/PLAN-11.md | 15 | doc | \| Last commit \| `e1b5f839`, 1 November 2026, 10:54 CET, "Document Bastion with the showcase pictures and the battlement mark." Everything  | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/PLAN-11.md | 17 | doc | \| Remotes \| `github` is `https://github.com/jongurakuqi/bastion.git` and `main` tracks it. `origin` is `JonGurakuqi/Sovereign-Oracle-Platf | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/PLAN-11.md | 33 | doc | \| Product rule \| `.cursor/rules/bastion.mdc` still names prompt 04 as the source of truth \| | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/PLAN-11.md | 95 | doc | \| D2 \| Land the uncommitted tree before any agent runs \| You commit it, on a branch, into `github` (`jongurakuqi/bastion`). It is far ove | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/PLAN-11.md | 100 | doc | \| D7 \| Bugbot \| Enable it on `jongurakuqi/bastion` for every pull request, using `.cursor/BUGBOT.md`. Enabling it is a dashboard switch,  | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/PLAN-11.md | 138 | doc | \| 0 \| You land the current tree on `jongurakuqi/bastion` (D2). I do not push \| Your time \| | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/PLAN-11.md | 150 | doc | 2. D2: you land the uncommitted tree, or tell me to prepare the branch without pushing. Pull requests cannot open until that exists on `gith | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/prompts/35-satellite-optical-layer.md | 1 | doc | # BASTION Prompt 35 - Satellite mode: Optical layer and a living-globe feel | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/prompt-19-phase-0/browser-audit.json | 169 | doc | "url": "/bastion-mark.svg", | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/prompt-19-phase-0/prod-startup.json | 10 | doc | "title": "Bastion" | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/prompt-19-phase-0/prod-startup.json | 23 | doc | "title": "System network demo · Bastion" | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/prompt-19-phase-0/prod-startup.json | 36 | doc | "title": "System network · Bastion" | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/prompt-19-phase-0/prod-startup.json | 49 | doc | "title": "Efficiency · Bastion" | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/prompt-19-phase-0/prod-startup.json | 62 | doc | "title": "Bastion" | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/PLAN-15.md | 4 | doc | Source: bastion-prompt-15-hologram-humans.md. Date: 29 November 2026. | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/agents/SHARED-READY.md | 40 | doc | \| `title` \| `string \\| null` \| `"Bastion"` \| Accessible name. `null` hides it from assistive tech (use when the parent link already has | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/agents/SHARED-READY.md | 50 | doc | \| `homeHref` \| `string` \| `"/dashboard"` \| Wordmark link target. Link has `aria-label="Bastion home"` \| | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/bastion-prompt-21.md | 1 | doc | # BASTION - Build Prompt 21: Touch and Sensation Layer (how it feels in the hand and under the cursor) | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/bastion-prompt-21.md | 7 | doc | You are the interaction-feel engineer for BASTION. The target is that the interface behaves like a physical object: it answers the moment yo | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/bastion-prompt-21.md | 83 | doc | **Be honest about platform limits.** Web support differs: the Vibration API exists on most Android browsers but not on iOS Safari, where web | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/DATA_SOURCES.md | 8 | doc | - Access: WMTS GetCapabilities and REST tiles on `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/`. The browser calls only the BASTION p | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/PLAN-09.md | 4 | doc | Source: `Frictionless_Auth_Bastion.pdf` (build prompt 09, 6 pages). The file has no text layer; it was read from rendered page images, so qu | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/PLAN-09.md | 15 | doc | \| Remembered state \| One `localStorage` key, `bastion.prefs.v1` (`src/lib/ui/prefs.ts`): palette, city style, flicker, reduced motion, tel | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/PLAN-09.md | 26 | doc | \| Domain \| `bastionsimulationplatform.vercel.app` only. Passkeys are bound to a domain (ROADMAP finding 6, decision D5) \| | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/PLAN-09.md | 114 | doc | Migration of existing data: `bastion.prefs.v1` is read once on first sign-in, validated against the new schemas, written to `user_state`, an | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/PLAN-09.md | 187 | doc | \| 1 \| This audit confirmed against the code as it then stands, ADRs 013 to 021, user state service, local mirror, migration of `bastion.pr | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/PLATFORM_SPLIT.md | 8 | doc | \| **Bastion (Preparedness)** \| `main` \| [`stellar-1/stellar-strategic-forces`](https://cursor.com/codebase/stellar-1/stellar-strategic-fo | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/PLATFORM_SPLIT.md | 34 | doc | ## 2. Bastion — Pandemic Preparedness (Environment B) — active on `main` | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/PLATFORM_SPLIT.md | 38 | doc | **Product name:** Bastion — Pandemic Preparedness Console | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/PLATFORM_SPLIT.md | 74 | doc | sovereign-oracle/          ← main = Bastion preparedness (this checkout) | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/PLAN-06.md | 4 | doc | Sources: `NPC - Interaction Patterns (1).pdf` (build prompt 06, 7 pages), `Bastion_Screenshots_Jon_Gurakuqi.pdf` (13 screenshots of the cons | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/PLAN-06.md | 192 | doc | \| R9 \| The project rule \| `.cursor/rules/bastion.mdc` still makes prompt 04 the source of truth, with WS5 unfinished and WS3, WS4, WS6 no | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/bastion-prompt-17b.md | 1 | doc | # BASTION - Build Prompt 17B: Neural View, make it look like a neural network | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/BASTION_MASTER_PLAN.md | 1 | doc | # BASTION - Crisis Wargame Simulation Platform | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/BASTION_MASTER_PLAN.md | 9 | doc | **Repository:** `https://github.com/jongurakuqi/bastion` | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/BASTION_MASTER_PLAN.md | 11 | doc | This document describes the Bastion codebase as it exists at the commit above. Claims cite file paths and, where useful, function or compone | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/BASTION_MASTER_PLAN.md | 26 | doc | Bastion is a browser console for civilian pandemic preparedness drills. A user opens a dark MapLibre globe, watches an educational SEIR-lite | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/BASTION_MASTER_PLAN.md | 34 | doc | Bastion is a civilian pandemic preparedness simulator. The product name, tagline, and constraint text live in `src/lib/brand.ts` (`BRAND`) a | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/BASTION_MASTER_PLAN.md | 50 | doc | The git history in this repository starts on 2 June 2026. Commits from April 2026 are **Not found in codebase**. Bastion itself begins on 22 | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/BASTION_MASTER_PLAN.md | 60 | doc | Bastion addresses that rehearsal problem with a civilian drill console. The landing page states the intent directly: "Rehearse the outbreak  | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/BASTION_MASTER_PLAN.md | 78 | doc | ### I.3 What makes Bastion different from a standard epidemic model | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/BASTION_MASTER_PLAN.md | 80 | doc | A standard compartment model usually returns a time series. Bastion wraps that series in an operational picture: | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/BASTION_MASTER_PLAN.md | 447 | doc | A score, grade, star rating, or numeric performance index for a Bastion run is **Not found in codebase**. The only "scoring" string in `src/ | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/BASTION_MASTER_PLAN.md | 532 | doc | `src/app/page.tsx` presents the product, four capability cards (Spread, Capacity, Policy, Cities), a three-step start list, and links to `/c | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/BASTION_MASTER_PLAN.md | 539 | doc | - Header with Bastion mark and tagline (`ConsoleChrome`, `BRAND.tagline`) | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/BASTION_MASTER_PLAN.md | 561 | doc | Routes `/about`, `/research`, `/programs`, `/publications`, and `/contact` still render the Apex Atlantic Policy Institute site (`src/app/(s | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/BASTION_MASTER_PLAN.md | 565 | doc | The mark is a teal battlement (`BastionMark`, `public/bastion-mark.svg`). Brand files live in `docs/brand/`. Showcase pictures live in `docs | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/BASTION_MASTER_PLAN.md | 589 | doc | Current `src/` contains no Anthropic import and no analyst panel. `@anthropic-ai/sdk` remains in `package.json` at locked version 0.100.1. ` | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/BASTION_MASTER_PLAN.md | 601 | doc | Bastion is a client-side Next.js 16 application. | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/BASTION_MASTER_PLAN.md | 636 | doc | Origin and Vercel split notes remain in `docs/PLATFORM_SPLIT.md`, `docs/DUAL_ENVIRONMENT.md`, and `docs/ORIGIN_HOSTING.md`. Several of those | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/BASTION_MASTER_PLAN.md | 644 | doc | \| 22 August 2026 \| Preparedness simulator, then Bastion name \| `7b92b71`, `166cfc8`, `522c622` \| | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/BASTION_MASTER_PLAN.md | 707 | doc | \| npm packages in this repo \| 1 (`bastion`) \| | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/BASTION_MASTER_PLAN.md | 724 | doc | \| Bastion-era commits \| 6 \| | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/BASTION_MASTER_PLAN.md | 747 | doc | These items are required if Bastion is to be a crisis wargame in the sense of scored decisions. None of them is implemented. | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/BASTION_MASTER_PLAN.md | 781 | doc | \| Document \| BASTION - Crisis Wargame Simulation Platform \| | Phase C: update product docs. Keep this audit as the allow-list. |
| docs/design-decisions.md | 5 | doc | - Optical tiles are rendered on the BASTION server from public Sentinel-2 visual COGs. A third-party tiler was rejected because the browser  | Phase C: update product docs. Keep this audit as the allow-list. |
| marketing/showcase.html | 5 | doc | <title>Bastion — Showcase</title> | Phase C: update product docs. Keep this audit as the allow-list. |
| marketing/showcase.html | 114 | doc | <div class="brand"><img src="../public/bastion-mark.svg" alt="">Bastion</div> | Phase C: update product docs. Keep this audit as the allow-list. |
| marketing/showcase.html | 126 | doc | <div class="brand"><img src="../public/bastion-mark.svg" alt="">Bastion</div> | Phase C: update product docs. Keep this audit as the allow-list. |
| marketing/showcase.html | 138 | doc | <div class="foot"><span>Bastion · Simulation platform</span><span>02</span></div> | Phase C: update product docs. Keep this audit as the allow-list. |
| marketing/showcase.html | 143 | doc | <div class="brand"><img src="../public/bastion-mark.svg" alt="">Bastion</div> | Phase C: update product docs. Keep this audit as the allow-list. |
| marketing/showcase.html | 150 | doc | <div class="foot"><span>Bastion · Simulation platform</span><span>03</span></div> | Phase C: update product docs. Keep this audit as the allow-list. |
| marketing/showcase.html | 155 | doc | <div class="brand"><img src="../public/bastion-mark.svg" alt="">Bastion</div> | Phase C: update product docs. Keep this audit as the allow-list. |
| marketing/showcase.html | 162 | doc | <div class="foot"><span>Bastion · Simulation platform</span><span>04</span></div> | Phase C: update product docs. Keep this audit as the allow-list. |
| marketing/showcase.html | 167 | doc | <div class="brand"><img src="../public/bastion-mark.svg" alt="">Bastion</div> | Phase C: update product docs. Keep this audit as the allow-list. |
| marketing/showcase.html | 174 | doc | <div class="foot"><span>Next.js · React · TypeScript · MapLibre GL</span><span>bastionsimulationplatform.vercel.app</span></div> | Phase C: update product docs. Keep this audit as the allow-list. |
| marketing/export.mjs | 19 | doc | await slides.shot(path.join(out, `bastion-0${i + 1}.jpg`), { x: 0, y: i * H, width: W, height: H }); | Phase C: update product docs. Keep this audit as the allow-list. |
| marketing/export.mjs | 21 | doc | await slides.pdf(path.join(out, "bastion-showcase.pdf")); | Phase C: update product docs. Keep this audit as the allow-list. |
| marketing/export.mjs | 38 | doc | for (const svg of ["bastion-mark.svg"]) { | Phase C: update product docs. Keep this audit as the allow-list. |
| marketing/export.mjs | 41 | doc | fs.copyFileSync(path.join(here, "bastion-lockup.svg"), path.join(brandOut, "bastion-lockup.svg")); | Phase C: update product docs. Keep this audit as the allow-list. |
| marketing/chrome.mjs | 12 | doc | const profile = fs.mkdtempSync(path.join(os.tmpdir(), "bastion-chrome-")); | Phase C: update product docs. Keep this audit as the allow-list. |
| marketing/brand.html | 44 | doc | <div data-export="bastion-logo-square.png" class="dark center" style="width:1024px;height:1024px"> | Phase C: update product docs. Keep this audit as the allow-list. |
| marketing/brand.html | 45 | doc | <img src="../public/bastion-mark.svg" width="560" height="560" alt=""> | Phase C: update product docs. Keep this audit as the allow-list. |
| marketing/brand.html | 48 | doc | <div data-export="bastion-mark-transparent.png" data-transparent="true" class="center" style="width:1024px;height:1024px"> | Phase C: update product docs. Keep this audit as the allow-list. |
| marketing/brand.html | 49 | doc | <img src="../public/bastion-mark.svg" width="1024" height="1024" alt=""> | Phase C: update product docs. Keep this audit as the allow-list. |
| marketing/brand.html | 52 | doc | <div data-export="bastion-lockup-dark.png" class="dark center" style="width:2400px;height:800px"> | Phase C: update product docs. Keep this audit as the allow-list. |
| marketing/brand.html | 53 | doc | <div class="lockup" style="font-size:250px"><img src="../public/bastion-mark.svg" width="300" height="300" alt="">Bastion</div> | Phase C: update product docs. Keep this audit as the allow-list. |
| marketing/brand.html | 56 | doc | <div data-export="bastion-lockup-transparent.png" data-transparent="true" class="center" style="width:2400px;height:800px"> | Phase C: update product docs. Keep this audit as the allow-list. |
| marketing/brand.html | 57 | doc | <div class="lockup" style="font-size:250px"><img src="../public/bastion-mark.svg" width="300" height="300" alt="">Bastion</div> | Phase C: update product docs. Keep this audit as the allow-list. |
| marketing/brand.html | 61 | doc | <div data-export="bastion-linkedin-banner.jpg" class="dark banner" style="width:1584px;height:396px;display:flex;flex-direction:column;justi | Phase C: update product docs. Keep this audit as the allow-list. |
| marketing/brand.html | 62 | doc | <div class="lockup" style="font-size:84px"><img src="../public/bastion-mark.svg" width="100" height="100" alt="">Bastion</div> | Phase C: update product docs. Keep this audit as the allow-list. |
| marketing/brand.html | 67 | doc | <img src="../public/bastion-mark.svg" width="112" height="112" alt=""> | Phase C: update product docs. Keep this audit as the allow-list. |
| marketing/brand.html | 72 | doc | <div class="lockup" style="font-size:34px"><img src="../public/bastion-mark.svg" width="44" height="44" alt="">Bastion</div> | Phase C: update product docs. Keep this audit as the allow-list. |
| marketing/bastion-lockup.svg | 1 | asset | <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 300" role="img" aria-label="Bastion"> | Phase B and C: replace the mark and favicon set. Do not change the live mark in Phase A. |
| marketing/bastion-lockup.svg | 5 | asset | <text x="300" y="186" fill="#e8fff9" font-family="Geist, Inter, -apple-system, 'Helvetica Neue', Arial, sans-serif" font-size="118" font-wei | Phase B and C: replace the mark and favicon set. Do not change the live mark in Phase A. |
| src/lib/dashboard/sound.ts | 22 | storage key | export const SOUND_STORAGE_KEY = "bastion.sound.v1"; | Phase C: copy to a seldon key, then remove the old key. No settings may be lost. |
| src/lib/preparedness/who-context.ts | 2 | comment | * Curated WHO / GHO–aligned public-health context for Bastion preparedness education. | Phase C: update or leave. Comments are not user-facing. |
| src/lib/preparedness/major-cities.ts | 2 | comment | * Capitals and large cities for Bastion city-focus drills. | Phase C: update or leave. Comments are not user-facing. |
| src/lib/preparedness/briefing.ts | 424 | code identifier | <title>Bastion briefing - ${esc(d.codename)}</title> | Phase C: rename only if the identifier is user-facing or stored. Internal names can wait. |
| src/lib/preparedness/briefing.ts | 452 | UI string | <div class="brand">BASTION · SCENARIO BRIEFING</div> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/lib/runs/store.ts | 51 | storage key | export const RUNS_STORAGE_KEY = "bastion.runs.v1"; | Phase C: copy to a seldon key, then remove the old key. No settings may be lost. |
| src/lib/optical/provider.ts | 1 | comment | /** Optical imagery provider contract. Tile URLs are BASTION proxy paths, never upstream hosts. */ | Phase C: update or leave. Comments are not user-facing. |
| src/lib/gate/topics.ts | 14 | UI string | "Bastion is a civilian preparedness exercise. You rehearse an outbreak response: how a situation spreads, how hospital load changes, and wha | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/lib/gate/topics.ts | 23 | UI string | "There is no separate store app. Bastion runs in the browser.", | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/lib/gate/topics.ts | 51 | UI string | "Bastion is a training exercise. Do not rely on it for a real emergency, a diagnosis, or a public-health order.", | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/lib/gate/topics.ts | 61 | UI string | "Bastion stores the name and email you submit, a hash of the password, and the sessions you open. A device cookie remembers this browser.", | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/lib/gate/topics.ts | 92 | UI string | "Bastion is a civilian preparedness exercise published as a website. No postal address or company registration is given here.", | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/lib/scenarios/command-briefing.ts | 139 | code identifier | <title>Bastion briefing - ${esc(doc.title)}</title> | Phase C: rename only if the identifier is user-facing or stored. Internal names can wait. |
| src/lib/scenarios/command-briefing.ts | 155 | UI string | <div class="brand">BASTION - SCENARIO BRIEFING</div> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/lib/scenarios/sources.ts | 283 | UI string | id: "bastion-spec-2026", | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/lib/scenarios/sources.ts | 284 | UI string | body: "BASTION", | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/lib/scenarios/sources.ts | 285 | code identifier | title: "Command Dashboard interface specification (Bastion_Command_Dashboard.pdf). Exercise values are illustrative", | Phase C: rename only if the identifier is user-facing or stored. Internal names can wait. |
| src/lib/scenarios/sources.ts | 292 | UI string | id: "bastion-catalog", | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/lib/scenarios/sources.ts | 293 | UI string | body: "BASTION", | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/lib/scenarios/drills.ts | 25 | UI string | return { value, display, sourceId: "bastion-catalog", derivation: DESIGN }; | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/lib/scenarios/drills.ts | 64 | UI string | routes: seedRegions.length > 1 ? [{ from: 0, to: 1, sourceId: "bastion-catalog" }] : [], | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/lib/scenarios/exercises.ts | 3 | comment | * sourced to the BASTION specification, never to the literature. | Phase C: update or leave. Comments are not user-facing. |
| src/lib/scenarios/exercises.ts | 13 | UI string | return { value, display, sourceId: "bastion-spec-2026", derivation: DESIGN }; | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/lib/scenarios/exercises.ts | 55 | UI string | { from: 0, to: 1, sourceId: "bastion-spec-2026" }, | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/lib/scenarios/exercises.ts | 56 | UI string | { from: 0, to: 2, sourceId: "bastion-spec-2026" }, | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/lib/scenarios/exercises.ts | 106 | UI string | { from: 0, to: 1, sourceId: "bastion-spec-2026" }, | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/lib/scenarios/exercises.ts | 107 | UI string | { from: 0, to: 2, sourceId: "bastion-spec-2026" }, | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/lib/gibs/map-layer.ts | 24 | UI string | return `bastiongibs://tile/{z}/{x}/{y}?layer=${encodeURIComponent(layerId)}&date=${encodeURIComponent(date)}&look=${look}`; | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/lib/gibs/map-layer.ts | 79 | UI string | addProtocol("bastiongibs", async (params) => { | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/lib/gibs/map-layer.ts | 80 | route | const url = new URL(params.url.replace("bastiongibs://", "https://bastion.local/")); | Phase C: add a permanent redirect if the public URL starts with /bastion. Keep data attributions. |
| src/lib/gibs/map-layer.ts | 89 | UI string | if (response.headers.get("X-Bastion-Tile") === "stale") staleSeen = true; | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/lib/brand.ts | 2 | comment | * Bastion — Pandemic Preparedness (Environment B). | Phase C: update or leave. Comments are not user-facing. |
| src/lib/brand.ts | 7 | UI string | name: "Bastion", | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/lib/brand.ts | 9 | UI string | fullTitle: "Bastion — Pandemic Preparedness Console", | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/lib/brand.ts | 10 | UI string | userAgent: "Bastion-Preparedness/1.0", | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/lib/community/board.ts | 75 | UI string | id: "bastion-team", | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/lib/community/board.ts | 76 | UI string | handle: "Bastion Team", | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/lib/community/board.ts | 139 | storage key | const STORAGE_KEY = "bastion.cic.v2"; | Phase C: copy to a seldon key, then remove the old key. No settings may be lost. |
| src/lib/modes/console-mode.ts | 10 | storage key | export const MODE_STORAGE_KEY = "bastion.console-mode.v1"; | Phase C: copy to a seldon key, then remove the old key. No settings may be lost. |
| src/lib/ui/prefs.ts | 26 | storage key | const KEY = "bastion.prefs.v1"; | Phase C: copy to a seldon key, then remove the old key. No settings may be lost. |
| src/server/export/workbook.ts | 155 | comment | /** Writes bastion.xlsx under the server data directory and returns the bytes. */ | Phase C: update or leave. Comments are not user-facing. |
| src/server/export/workbook.ts | 169 | UI string | writeAtomic(path.join(config.dataDir, "bastion.xlsx"), bytes); | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/server/export/workbook.ts | 171 | UI string | if (fs.existsSync(desktop)) writeAtomic(path.join(desktop, "Bastion.xlsx"), bytes); | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/server/dal/migrations/0001_identity.sql | 1 | code identifier | -- BASTION account system, migration 0001. | Phase C: rename only if the identifier is user-facing or stored. Internal names can wait. |
| src/server/gibs/upstream.ts | 15 | route | export const GIBS_USER_AGENT = "Bastion/0.1 (+https://bastionsimulation.com; security@bastionsimulation.com)"; | Phase C: add a permanent redirect if the public URL starts with /bastion. Keep data attributions. |
| src/server/config.ts | 34 | UI string | rpName: str("BX_RP_NAME", "Bastion"), | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/server/config.ts | 82 | UI string | from: str("BX_MAIL_FROM", "Bastion <security@bastionsimulation.com>"), | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/server/mail/templates.ts | 32 | UI string | const SIGN = "\n\nBastion account security\nThis message was sent because of activity on your Bastion account."; | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/server/mail/templates.ts | 45 | route | export function activationHtml(v: { name?: string; link: string }, imgSrc = "cid:bastion-mark.png"): string { | Phase C: add a permanent redirect if the public URL starts with /bastion. Keep data attributions. |
| src/server/mail/templates.ts | 48 | UI string | return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Activate your B | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/server/mail/templates.ts | 55 | UI string | <p style="margin:0 0 18px;font-size:12px;line-height:1;letter-spacing:0.32em;font-weight:700;color:#ffffff;">BASTION</p> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/server/mail/templates.ts | 89 | UI string | subject: "Activate your Bastion account", | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/server/mail/templates.ts | 94 | UI string | return { subject: "Sign-in attempt for your Bastion account", body: `${hi}Someone tried to create a Bastion account with this address. You a | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/server/mail/templates.ts | 96 | UI string | return { subject: "Reset your Bastion password", body: `${hi}Use this link to choose a new password:\n${v.link}\n\nThe link is valid for 30  | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/server/mail/templates.ts | 98 | UI string | return { subject: "Your Bastion password was changed", body: `${hi}The password on your account was changed and every other session was sign | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/server/mail/templates.ts | 102 | UI string | return { subject: "Verification paused on your Bastion account", body: `${hi}There were repeated failed verification codes on your account,  | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/server/mail/templates.ts | 104 | UI string | return { subject: "A passkey was added to your Bastion account", body: `${hi}A passkey named "${v.detail}" was added.${notMe(v)}${SIGN}` }; | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/server/mail/templates.ts | 106 | UI string | return { subject: "A passkey was removed from your Bastion account", body: `${hi}The passkey "${v.detail}" was removed.${notMe(v)}${SIGN}` } | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/server/mail/templates.ts | 108 | UI string | return { subject: "New recovery codes for your Bastion account", body: `${hi}A new set of ten recovery codes was created. The previous codes | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/server/mail/templates.ts | 110 | UI string | return { subject: "Confirm your Bastion recovery email", body: `${hi}Confirm this address as the recovery email for a Bastion account:\n${v. | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/server/mail/templates.ts | 112 | UI string | return { subject: "Your Bastion recovery email changed", body: `${hi}${v.detail ?? "The recovery email on your account changed."}${notMe(v)} | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/server/mail/templates.ts | 114 | UI string | return { subject: "Confirm your new Bastion sign-in email", body: `${hi}Confirm this address as the sign-in email for your Bastion account:\ | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/server/mail/templates.ts | 116 | UI string | return { subject: "Your Bastion sign-in email changed", body: `${hi}${v.detail ?? "The sign-in email on your account changed."}${notMe(v)}${ | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/server/mail/templates.ts | 118 | UI string | return { subject: "New sign-in to your Bastion account", body: `${hi}Your account was signed in to from a device or location we have not see | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/server/mail/templates.ts | 120 | UI string | return { subject: "Your Bastion data export is ready", body: `${hi}Your archive is ready. Download it while signed in:\n${v.link}\n\nThe lin | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/server/mail/templates.ts | 122 | UI string | return { subject: "Your Bastion account is scheduled for deletion", body: `${hi}Your account will be deleted on ${v.date}. Every session was | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/server/mail/templates.ts | 124 | UI string | return { subject: "Deletion of your Bastion account was cancelled", body: `${hi}Your account will not be deleted.${notMe(v)}${SIGN}` }; | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/server/mail/templates.ts | 126 | UI string | return { subject: "Your Bastion account was secured", body: `${hi}Every session was signed out. Follow the password reset email we just sent | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/server/auth/password.ts | 38 | UI string | dummyHash ??= hashPassword("bastion-timing-equaliser-not-a-password"); | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/server/auth/password.ts | 48 | UI string | headers: { "Add-Padding": "true", "User-Agent": "Bastion-Account-Security" }, | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/server/mail/internet.ts | 20 | UI string | const alt = "bastion-alt"; | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/server/mail/internet.ts | 23 | UI string | const rel = "bastion-rel"; | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/server/mail/internet.ts | 37 | route | "Content-ID: <bastion-mark.png>", | Phase C: add a permanent redirect if the public URL starts with /bastion. Keep data attributions. |
| src/server/mail/internet.ts | 38 | route | 'Content-Disposition: inline; filename="bastion-mark.png"', | Phase C: add a permanent redirect if the public URL starts with /bastion. Keep data attributions. |
| src/server/mail/internet.ts | 153 | UI string | await session.command("EHLO bastion", [250]); | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/server/mail/internet.ts | 179 | UI string | await session.command("EHLO bastion", [250]); | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/server/mail/internet.ts | 217 | route | ? [{ filename: "bastion-mark.png", content: card.image.toString("base64"), content_type: "image/png", content_id: "bastion-mark.png" }] | Phase C: add a permanent redirect if the public URL starts with /bastion. Keep data attributions. |
| src/server/mail/outbox.ts | 24 | UI string | const eml = `X-Bastion-Template: ${m.template}\n${mailContent({ | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/server/mail/outbox.ts | 25 | UI string | from: "Bastion <security@localhost>", | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/server/mail/outbox.ts | 33 | UI string | console.info(`[bastion-mail] ${m.template} saved locally. No mail provider is configured, so it was not sent.`); | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/server/mail/outbox.ts | 64 | UI string | deliverOutbox().catch((err) => console.error("[bastion-mail] delivery run failed", err instanceof Error ? err.message : err)); | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/dashboard/Dashboard.tsx | 34 | storage key | const VIEW_KEY = "bastion.dashboard.view.v1"; | Phase C: copy to a seldon key, then remove the old key. No settings may be lost. |
| src/components/dashboard/PreviewGlobe.tsx | 43 | storage key | const ORIENT_KEY = "bastion.dashboard.globe.v1"; | Phase C: copy to a seldon key, then remove the old key. No settings may be lost. |
| src/components/preparedness/PreparednessShell.tsx | 818 | UI string | className={`bastion-console relative h-[100dvh] w-screen overflow-hidden bg-[#04060a] ${modeFade ? "is-mode-fade" : ""} ${camera?.view.band  | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/PreparednessShell.tsx | 1103 | UI string | <div className="osiris-map-panel-section bastion-focus-cities"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/PreparednessShell.tsx | 1105 | UI string | <p className="bastion-focus-cities-hint"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/PreparednessShell.tsx | 1109 | UI string | className="bastion-city-search" | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/PreparednessShell.tsx | 1116 | UI string | <ul className="bastion-focus-city-list"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/PreparednessShell.tsx | 1160 | UI string | <div className="osiris-map-panel-section bastion-who-blurb"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/PreparednessShell.tsx | 1162 | UI string | <p className="bastion-who-summary">{whoContext.summary}</p> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/PreparednessShell.tsx | 1163 | UI string | <ul className="bastion-who-stats"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/PreparednessShell.tsx | 1171 | UI string | <p className="bastion-who-attr">{WHO_ATTRIBUTION}</p> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/PreparednessShell.tsx | 1242 | UI string | <li className="bastion-hospital-footnote"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/RenderHud.ts | 11 | UI string | root.className = "bastion-hud"; | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/SatelliteShell.tsx | 177 | UI string | const panelRects = ["[data-sat-region='panel']", ".bastion-nav", ".sat-badge", ".sat-age", ".sat-furniture"].flatMap((selector) => { | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/server/services/security.ts | 199 | UI string | return { secret, uri: totpUri(secret, emails.primary?.address ?? "Bastion account") }; | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/server/services/privacy.ts | 127 | UI string | format: "bastion-export/1", | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/server/services/privacy.ts | 138 | UI string | "bastion-export.json": strToU8(JSON.stringify(doc, null, 2)), | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/server/services/privacy.ts | 144 | UI string | "README.txt": strToU8("Bastion personal data export. JSON and CSV contain the same records. Generated under GDPR Articles 15 and 20.\r\n"), | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/server/services/privacy.ts | 197 | UI string | return { file: job.archive_path, filename: `bastion-export-${now.toISOString().slice(0, 10)}.zip` }; | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/PreparednessMap.tsx | 1319 | UI string | <div ref={tipRef} className="bastion-map-tip" role="tooltip" aria-hidden> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/PreparednessMap.tsx | 1323 | UI string | <p ref={creditRef} className="bastion-aerial-credit"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/server/services/identity.ts | 353 | UI string | const address = `passkey-${userId.replace(/-/g, "").slice(0, 12)}@passkey.bastionsimulation.com`; | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/NavWidget.tsx | 136 | UI string | <aside className="bastion-nav pointer-events-auto" aria-label="Map navigation"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/NavWidget.tsx | 139 | UI string | className="bastion-nav-compass" | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/NavWidget.tsx | 153 | UI string | <circle cx="32" cy="32" r="29" className="bastion-nav-ring" /> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/NavWidget.tsx | 166 | UI string | className="bastion-nav-tick" | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/NavWidget.tsx | 171 | UI string | <path d="M32 10 L37.5 33 L32 30 L26.5 33 Z" className="bastion-nav-north" /> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/NavWidget.tsx | 172 | UI string | <path d="M32 54 L37.5 33 L32 36 L26.5 33 Z" className="bastion-nav-south" /> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/NavWidget.tsx | 173 | UI string | <text x="32" y="8.6" textAnchor="middle" className="bastion-nav-n"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/NavWidget.tsx | 180 | UI string | <div className="bastion-nav-zoom"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/NavWidget.tsx | 181 | UI string | <button type="button" className="bastion-nav-btn" data-tip="Zoom in (+)" aria-label="Zoom in" onClick={() => camera?.zoomBy(3.2)}> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/NavWidget.tsx | 184 | UI string | <div className="bastion-nav-slider" data-tip="Drag to zoom"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/NavWidget.tsx | 208 | UI string | <button type="button" className="bastion-nav-btn" data-tip="Zoom out (−)" aria-label="Zoom out" onClick={() => camera?.zoomBy(-3.2)}> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/NavWidget.tsx | 213 | UI string | <div className="bastion-nav-rule" /> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/NavWidget.tsx | 215 | UI string | <button type="button" className="bastion-nav-btn" data-tip="Reset view (0)" aria-label="Reset view" onClick={() => camera?.resetView()}> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/NavWidget.tsx | 219 | UI string | <button type="button" className="bastion-nav-btn" data-tip="Home: whole globe (H)" aria-label="Home" onClick={() => camera?.home()}> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/NavWidget.tsx | 228 | UI string | className="bastion-nav-btn bastion-nav-hot" | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/NavWidget.tsx | 238 | UI string | <span ref={badgeRef} className="bastion-nav-badge" /> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/NavWidget.tsx | 241 | UI string | <button type="button" className="bastion-nav-btn" data-tip="Full screen (F)" aria-label="Full screen" onClick={() => void camera?.toggleFull | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/NavWidget.tsx | 245 | UI string | <div className="bastion-nav-mode" role="group" aria-label="Map projection"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/NavWidget.tsx | 266 | UI string | <div className="bastion-nav-readout" aria-live="off"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/NavWidget.tsx | 267 | UI string | <span className="bastion-nav-readout-row" title="Zoom level · tilt"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/NavWidget.tsx | 270 | UI string | <span ref={placeRef} className="bastion-nav-place"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/PathogenTable.tsx | 49 | UI string | <aside className="bastion-pathogen-rail pointer-events-auto" aria-label="Pathogen catalog"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/PathogenTable.tsx | 50 | UI string | <div className="osiris-layer-panel glass-panel bastion-pathogen-panel"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/PathogenTable.tsx | 55 | UI string | <p className="bastion-pathogen-disclaimer"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/PathogenTable.tsx | 59 | UI string | <div className="osiris-layer-panel-scroll styled-scrollbar bastion-pathogen-scroll"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/PathogenTable.tsx | 61 | UI string | <div key={cat} className="bastion-pathogen-group"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/PathogenTable.tsx | 73 | UI string | className={`osiris-layer-row bastion-pathogen-row ${on ? "osiris-layer-row-on" : ""}`} | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/PathogenTable.tsx | 77 | UI string | className="bastion-pathogen-check" | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/PathogenTable.tsx | 88 | UI string | className="bastion-pathogen-main" | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/GoToSearch.tsx | 76 | UI string | <div ref={boxRef} className="bastion-goto pointer-events-auto"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/GoToSearch.tsx | 77 | UI string | <svg className="bastion-goto-icon" viewBox="0 0 24 24" width="13" height="13" aria-hidden fill="none" stroke="currentColor" strokeWidth="2"  | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/GoToSearch.tsx | 86 | UI string | aria-controls="bastion-goto-list" | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/GoToSearch.tsx | 120 | UI string | <kbd className="bastion-goto-key" aria-hidden> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/GoToSearch.tsx | 124 | UI string | <ul id="bastion-goto-list" className="bastion-goto-list glass-panel" role="listbox"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/GoToSearch.tsx | 125 | UI string | {results.length === 0 && <li className="bastion-goto-empty">No match</li>} | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/GoToSearch.tsx | 134 | UI string | <span className="bastion-goto-label">{p.label}</span> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/GoToSearch.tsx | 135 | UI string | <span className="bastion-goto-sub">{p.sub}</span> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/GoToSearch.tsx | 136 | UI string | <span className={`bastion-goto-kind kind-${p.kind}`}>{p.kind}</span> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/AskMap.tsx | 85 | UI string | className="bastion-ask" | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/AskMap.tsx | 104 | UI string | className={`bastion-pin${hot === pin.id ? " on" : ""}`} | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/AskMap.tsx | 110 | UI string | <span className="bastion-pin-mark" aria-hidden> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/AskMap.tsx | 113 | UI string | {pin.showLabel && <span className="bastion-pin-label">{pin.count > 1 ? `${pin.count} places` : pin.name}</span>} | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/AskMap.tsx | 118 | UI string | <aside className="bastion-ask-cards" aria-label="Map results"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/AskMap.tsx | 120 | UI string | <p className="bastion-ask-empty">{askStreetNote(asked) ?? "Nothing in this scenario matches that."}</p> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/AskMap.tsx | 126 | UI string | className={`bastion-ask-card${hot === hit.id ? " on" : ""}`} | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/AskMap.tsx | 131 | UI string | <span className="bastion-ask-name">{hit.name}</span> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/AskMap.tsx | 132 | UI string | <span className="bastion-ask-type">{hit.typeLabel}</span> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/AskMap.tsx | 133 | UI string | <span className="bastion-ask-figure">{hit.figure}</span> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/AskMap.tsx | 134 | UI string | <span className="bastion-ask-summary">{hit.summary}</span> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/AskMap.tsx | 138 | UI string | {zoom < 11 && hits.length > 3 && <p className="bastion-ask-note">Pins are grouped. Zoom in and they split.</p>} | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/CityDetailPanel.tsx | 5 | comment | * Glass panel consistent with Maritime / Bastion chrome. | Phase C: update or leave. Comments are not user-facing. |
| src/components/preparedness/CityDetailPanel.tsx | 44 | UI string | className={`bastion-city-panel glass-panel pointer-events-auto${shifted ? " bastion-city-panel-shifted" : ""}`} | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/CityDetailPanel.tsx | 48 | UI string | <header className="bastion-city-panel-head"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/CityDetailPanel.tsx | 50 | UI string | <div className="bastion-city-kicker">City focus</div> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/CityDetailPanel.tsx | 51 | UI string | <h2 className="bastion-city-title">{metrics.name}</h2> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/CityDetailPanel.tsx | 52 | UI string | <div className="bastion-city-sub"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/CityDetailPanel.tsx | 62 | UI string | <div className="bastion-city-panel-body styled-scrollbar"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/CityDetailPanel.tsx | 63 | UI string | <dl className="bastion-city-stats"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/CityDetailPanel.tsx | 90 | UI string | <div className="bastion-city-block"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/CityDetailPanel.tsx | 92 | UI string | <div className="bastion-city-stress-row"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/CityDetailPanel.tsx | 93 | UI string | <span className="bastion-city-stress-dot" style={{ background: stress.color }} /> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/CityDetailPanel.tsx | 95 | UI string | <span className="bastion-city-stress-meta"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/CityDetailPanel.tsx | 99 | UI string | <div className="bastion-city-bar" aria-hidden> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/CityDetailPanel.tsx | 101 | UI string | className="bastion-city-bar-fill" | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/CityDetailPanel.tsx | 107 | UI string | <div className="bastion-city-block"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/CityDetailPanel.tsx | 109 | UI string | <p className="bastion-city-pathogen-name">{metrics.pathogenName}</p> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/CityDetailPanel.tsx | 110 | UI string | <p className="bastion-city-pathogen-blurb">{metrics.pathogenBlurb}</p> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/CityDetailPanel.tsx | 113 | UI string | <p className="bastion-city-footnote"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/CityDetailPanel.tsx | 119 | UI string | <button type="button" className="bastion-city-refocus" onClick={onRefocus}> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/MiniMap.tsx | 116 | UI string | className="bastion-minimap pointer-events-auto" | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/MiniMap.tsx | 123 | UI string | <div ref={rectRef} className="bastion-minimap-view" /> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/MiniMap.tsx | 124 | UI string | <div ref={dotRef} className="bastion-minimap-dot" /> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/TimeControl.tsx | 57 | UI string | className="map-mode-btn map-mode-btn-active bastion-stress-drill-btn" | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/TimeControl.tsx | 77 | UI string | <p className="bastion-focus-cities-hint" style={{ marginTop: 6 }}> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/BriefingOverlay.tsx | 96 | UI string | className="bastion-brief" | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/BriefingOverlay.tsx | 99 | UI string | aria-labelledby="bastion-brief-title" | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/BriefingOverlay.tsx | 102 | UI string | <div className="bastion-brief-frame"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/BriefingOverlay.tsx | 103 | UI string | <header className="bastion-brief-head"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/BriefingOverlay.tsx | 104 | UI string | <div className="bastion-brief-titles"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/BriefingOverlay.tsx | 105 | UI string | <div className="bastion-brief-kicker">BASTION · SCENARIO BRIEFING</div> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/BriefingOverlay.tsx | 106 | UI string | <h1 id="bastion-brief-title" className="bastion-brief-title"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/BriefingOverlay.tsx | 109 | UI string | <div className="bastion-brief-sub"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/BriefingOverlay.tsx | 119 | UI string | <div className="bastion-brief-chips"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/BriefingOverlay.tsx | 120 | UI string | <span className="bastion-brief-chip" title={`${doc.words} words`}> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/BriefingOverlay.tsx | 123 | UI string | <span className={`bastion-brief-chip ${mode === "start" ? "is-paused" : ""}`}> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/BriefingOverlay.tsx | 129 | UI string | <div className="bastion-brief-body styled-scrollbar"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/BriefingOverlay.tsx | 130 | UI string | <div className="bastion-brief-grid"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/BriefingOverlay.tsx | 132 | UI string | <div className="bastion-brief-col"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/BriefingOverlay.tsx | 133 | UI string | <section className="bastion-brief-card" aria-labelledby="brief-sit"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/BriefingOverlay.tsx | 156 | UI string | <section className="bastion-brief-card" aria-labelledby="brief-role"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/BriefingOverlay.tsx | 163 | UI string | <span className="bastion-brief-dim"> · reports to {doc.role.reportsTo}</span> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/BriefingOverlay.tsx | 166 | UI string | <ul className="bastion-brief-list is-can"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/BriefingOverlay.tsx | 171 | UI string | <ul className="bastion-brief-list is-cannot"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/BriefingOverlay.tsx | 180 | UI string | <div className="bastion-brief-col"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/BriefingOverlay.tsx | 181 | UI string | <section className="bastion-brief-card" aria-labelledby="brief-obj"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/BriefingOverlay.tsx | 186 | UI string | <ol className="bastion-brief-obj"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/BriefingOverlay.tsx | 191 | UI string | <span className="bastion-brief-obj-text">{o.text}</span> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/BriefingOverlay.tsx | 192 | UI string | <span className="bastion-brief-pts">{o.points}</span> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/BriefingOverlay.tsx | 194 | UI string | <span className={`bastion-brief-status is-${st.status}`}> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/BriefingOverlay.tsx | 203 | UI string | <ul className="bastion-brief-list"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/BriefingOverlay.tsx | 211 | UI string | <section className="bastion-brief-card" aria-labelledby="brief-score"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/BriefingOverlay.tsx | 222 | UI string | <p className={`bastion-brief-live ${card.failed ? "is-fail" : ""}`}> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/BriefingOverlay.tsx | 233 | UI string | <p className="bastion-brief-dim">The run fails if any of these happen:</p> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/BriefingOverlay.tsx | 234 | UI string | <ul className="bastion-brief-list is-fail"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/BriefingOverlay.tsx | 241 | UI string | <p className="bastion-brief-dim">There is no failure state.</p> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/BriefingOverlay.tsx | 247 | UI string | <div className="bastion-brief-col"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/BriefingOverlay.tsx | 248 | UI string | <section className="bastion-brief-card" aria-labelledby="brief-expect"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/BriefingOverlay.tsx | 253 | UI string | <ol className="bastion-brief-phases"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/BriefingOverlay.tsx | 256 | UI string | <span className="bastion-brief-phase-days">{p.days}</span> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/BriefingOverlay.tsx | 264 | UI string | <ul className="bastion-brief-list"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/BriefingOverlay.tsx | 274 | UI string | <p className="bastion-brief-dim"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/BriefingOverlay.tsx | 283 | UI string | <section className="bastion-brief-card bastion-brief-res" aria-labelledby="brief-res"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/BriefingOverlay.tsx | 287 | UI string | <div className="bastion-brief-res-row"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/BriefingOverlay.tsx | 288 | UI string | <div className="bastion-brief-stats"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/BriefingOverlay.tsx | 306 | UI string | <div className="bastion-brief-res-text"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/BriefingOverlay.tsx | 328 | UI string | <p className="bastion-brief-note"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/BriefingOverlay.tsx | 336 | UI string | <section className="bastion-brief-card bastion-brief-controls" aria-labelledby="brief-ctl"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/BriefingOverlay.tsx | 340 | UI string | <div className="bastion-brief-ctl-grid"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/BriefingOverlay.tsx | 342 | UI string | <div key={g.title} className="bastion-brief-ctl-group"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/BriefingOverlay.tsx | 345 | UI string | <div key={r.keys} className="bastion-brief-ctl-row"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/BriefingOverlay.tsx | 356 | UI string | <footer className="bastion-brief-foot"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/BriefingOverlay.tsx | 359 | UI string | className="bastion-brief-btn is-ghost" | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/BriefingOverlay.tsx | 365 | UI string | <span className="bastion-brief-foot-note"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/BriefingOverlay.tsx | 369 | UI string | <span className="bastion-brief-foot-esc"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/BriefingOverlay.tsx | 376 | UI string | className="bastion-brief-btn is-primary" | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/ModeSwitch.tsx | 14 | UI string | <div className="bastion-mode-switch pointer-events-auto" role="group" aria-label="Console mode"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/gate/GateGlobe.tsx | 343 | route | <a className={s.qr} data-gate-qr="" href="https://app.bastionsimulation.com"> | Phase C: add a permanent redirect if the public URL starts with /bastion. Keep data attributions. |
| src/components/preparedness/ConsoleChrome.tsx | 4 | route | import BastionLogo from "@/components/BastionLogo"; | Phase C: add a permanent redirect if the public URL starts with /bastion. Keep data attributions. |
| src/components/preparedness/ConsoleChrome.tsx | 34 | code identifier | <BastionLogo size={18} className="text-[var(--accent)]" /> | Phase C: rename only if the identifier is user-facing or stored. Internal names can wait. |
| src/components/preparedness/ConsoleChrome.tsx | 36 | UI string | {left && <div className="bastion-chrome-left">{left}</div>} | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/ConsoleChrome.tsx | 37 | UI string | {center && <div className="bastion-chrome-center">{center}</div>} | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/ConsoleChrome.tsx | 38 | UI string | {right && <div className="bastion-chrome-right">{right}</div>} | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/gate/GateScreen.tsx | 358 | code identifier | <p className={s.mark}>BASTION</p> | Phase C: rename only if the identifier is user-facing or stored. Internal names can wait. |
| src/components/gate/GateScreen.tsx | 368 | code identifier | By continuing, you agree to Bastion&apos;s <Link href="/terms">Terms of Service</Link>,{" "} | Phase C: rename only if the identifier is user-facing or stored. Internal names can wait. |
| src/components/preparedness/PanelTabs.tsx | 45 | UI string | <nav className="bastion-tabs pointer-events-auto" aria-label="Console panels"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/PanelTabs.tsx | 51 | UI string | className={`bastion-tab ${layersVisible ? "bastion-tab-on" : ""}`} | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/PanelTabs.tsx | 64 | UI string | className={`bastion-tab ${on ? "bastion-tab-on" : ""}`} | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/PanelTabs.tsx | 70 | UI string | <span className="bastion-tab-sep" aria-hidden="true" /> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/PanelTabs.tsx | 76 | UI string | className={`bastion-tab bastion-tab-briefing ${briefingOpen ? "bastion-tab-on" : ""}`} | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/PanelTabs.tsx | 85 | UI string | className={`bastion-tab bastion-tab-briefing ${active === "scenarios" ? "bastion-tab-on" : ""}`} | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/PanelTabs.tsx | 94 | UI string | className={`bastion-tab ${settingsOpen ? "bastion-tab-on" : ""}`} | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/PanelTabs.tsx | 103 | UI string | className={`bastion-tab ${helpOpen ? "bastion-tab-on" : ""}`} | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/gate/GateFooter.tsx | 15 | code identifier | <span>© {new Date().getFullYear()} Bastion</span> | Phase C: rename only if the identifier is user-facing or stored. Internal names can wait. |
| src/components/preparedness/TelemetryBar.tsx | 170 | UI string | <div className="bastion-tele pointer-events-auto" role="group" aria-label="Mission telemetry"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/TelemetryBar.tsx | 171 | UI string | <div className="bastion-tele-gauge" title="Camera altitude above the ground, in km"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/TelemetryBar.tsx | 173 | UI string | <path d={TRACK} className="bastion-tele-track" fill="none" /> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/TelemetryBar.tsx | 177 | UI string | className="bastion-tele-arc" | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/TelemetryBar.tsx | 181 | UI string | <text x="32" y="20" textAnchor="middle" className="bastion-tele-label"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/TelemetryBar.tsx | 184 | UI string | <text ref={altValueRef} x="32" y="36" textAnchor="middle" fontSize="14" className="bastion-tele-value"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/TelemetryBar.tsx | 187 | UI string | <text x="32" y="46" textAnchor="middle" className="bastion-tele-unit"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/TelemetryBar.tsx | 193 | UI string | <div className="bastion-tele-clock" aria-live="off"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/TelemetryBar.tsx | 194 | UI string | <div className="bastion-tele-time"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/TelemetryBar.tsx | 195 | UI string | <span className="bastion-tele-plus">T+</span> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/TelemetryBar.tsx | 196 | UI string | <span className="bastion-tele-day">D{pad(day)}</span> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/TelemetryBar.tsx | 197 | UI string | <span className="bastion-tele-hms"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/TelemetryBar.tsx | 201 | UI string | <div className="bastion-tele-sub"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/TelemetryBar.tsx | 208 | UI string | {!playing && <span className="bastion-tele-paused">PAUSED</span>} | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/TelemetryBar.tsx | 211 | UI string | <div className="bastion-tele-progress" aria-hidden> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/TelemetryBar.tsx | 217 | UI string | <div className="bastion-tele-gauge" title="Camera attitude: north and tilt (the compass rose, seen as the camera sees it)"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/TelemetryBar.tsx | 220 | UI string | <circle r="23" className="bastion-tele-disc" /> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/TelemetryBar.tsx | 221 | UI string | <circle r="11.5" className="bastion-tele-disc is-faint" /> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/TelemetryBar.tsx | 222 | UI string | <line x1="0" y1="-23" x2="0" y2="23" className="bastion-tele-spoke" /> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/TelemetryBar.tsx | 223 | UI string | <line x1="-23" y1="0" x2="23" y2="0" className="bastion-tele-spoke" /> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/TelemetryBar.tsx | 224 | UI string | <line x1="0" y1="-23" x2="0" y2="0" className="bastion-tele-north" /> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/TelemetryBar.tsx | 226 | UI string | <text ref={nRef} x="32" y="6" textAnchor="middle" className="bastion-tele-n"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/TelemetryBar.tsx | 229 | UI string | <text ref={pitchRef} x="32" y="62" textAnchor="middle" className="bastion-tele-unit"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/TelemetryBar.tsx | 236 | UI string | className="bastion-tele-gauge" | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/TelemetryBar.tsx | 240 | UI string | <circle cx="32" cy="32" r="29" className="bastion-tele-track" fill="none" /> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/preparedness/TelemetryBar.tsx | 247 | UI string | className={`bastion-tele-dot is-${stressBand(stress[i] ?? 0)}`} | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/account/AccountScreen.tsx | 320 | storage key | <button className={s.textBtn} type="button" onClick={() => { window.localStorage.removeItem("bastion.prefs.v1"); window.localStorage.removeI | Phase C: copy to a seldon key, then remove the old key. No settings may be lost. |
| src/components/community/Community.tsx | 93 | UI string | <Link href="/dashboard" className={s.home} aria-label="Bastion home"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/BastionLogo.tsx | 3 | comment | /** Bastion wordmark — text only (no mark). Maritime-chrome parity. */ | Phase C: update or leave. Comments are not user-facing. |
| src/components/BastionLogo.tsx | 4 | code identifier | export default function BastionLogo({ | Phase C: rename only if the identifier is user-facing or stored. Internal names can wait. |
| src/components/BastionLogo.tsx | 21 | UI string | aria-label="Bastion" | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/BastionLogo.tsx | 32 | code identifier | BASTION | Phase C: rename only if the identifier is user-facing or stored. Internal names can wait. |
| src/components/audio/MusicToggle.tsx | 30 | UI string | const pressed = compact ? `bastion-tab bastion-tab-music${music.enabled ? " bastion-tab-on" : ""}` : className; | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/brand/Wordmark.tsx | 13 | comment | * BASTION wordmark: wide-tracked capitals, 120 x 13 at 1x, drawn in currentColor. | Phase C: update or leave. Comments are not user-facing. |
| src/components/brand/Wordmark.tsx | 17 | UI string | export function Wordmark({ width = VIEW_W, className, title = "Bastion" }: WordmarkProps) { | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/components/brand/Wordmark.tsx | 42 | code identifier | BASTION | Phase C: rename only if the identifier is user-facing or stored. Internal names can wait. |
| src/styles/modes.css | 4 | style selector | .bastion-console[data-console-mode="satellite"] { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/modes.css | 11 | style selector | .bastion-console[data-console-mode="satellite"] .bastion-minimap { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/modes.css | 15 | style selector | .bastion-mode-switch { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/modes.css | 26 | style selector | .bastion-mode-switch button { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/modes.css | 41 | style selector | .bastion-mode-switch button.is-on { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/modes.css | 46 | style selector | .bastion-console.is-mode-fade .sim-only, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/modes.css | 47 | style selector | .bastion-console.is-mode-fade .sat-shell { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/modes.css | 52 | style selector | .bastion-console .sim-only, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/modes.css | 53 | style selector | .bastion-console .sat-shell { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/modes.css | 58 | style selector | .bastion-console.is-mode-fade .sim-only, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/modes.css | 59 | style selector | .bastion-console.is-mode-fade .sat-shell, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/modes.css | 60 | style selector | .bastion-console .sim-only, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/modes.css | 61 | style selector | .bastion-console .sat-shell { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/modes.css | 66 | style selector | .bastion-console[data-console-mode="satellite"] .sim-only, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/modes.css | 67 | style selector | .bastion-console[data-console-mode="simulation"] .sat-shell { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/modes.css | 318 | style selector | .bastion-console .holo-panel { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/modes.css | 329 | style selector | .bastion-console .holo-panel:not(.is-collapsed) .holo-panel-fold, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/modes.css | 330 | style selector | .bastion-console .holo-panel:not(.is-collapsed) .holo-panel-body { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/modes.css | 334 | style selector | .bastion-console .holo-panel:not(.is-collapsed) .holo-panel-body { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/modes.css | 338 | style selector | .bastion-console .holo-panel .osiris-layer-rail, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/modes.css | 339 | style selector | .bastion-console .holo-panel .osiris-slideout, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/modes.css | 340 | style selector | .bastion-console .holo-panel .bastion-city-panel { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/modes.css | 344 | style selector | .bastion-console .holo-panel { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/modes.css | 349 | style selector | .bastion-console[data-phone-sheet="layers"] .holo-panel[aria-label="Map layers"], | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/modes.css | 350 | style selector | .bastion-console[data-phone-sheet="people"] .holo-panel[aria-label="People"], | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/modes.css | 351 | style selector | .bastion-console[data-phone-sheet="legend"] .holo-panel[aria-label="Legend"], | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/modes.css | 352 | style selector | .bastion-console[data-phone-sheet="pathogens"] .holo-panel[aria-label="Pathogens"], | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/modes.css | 353 | style selector | .bastion-console[data-phone-sheet="map"] .holo-panel[aria-label="View and time"], | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/modes.css | 354 | style selector | .bastion-console[data-phone-sheet="regions"] .holo-panel[aria-label="Regions"], | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/modes.css | 355 | style selector | .bastion-console[data-phone-sheet="hospitals"] .holo-panel[aria-label="Hospital stress"], | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/modes.css | 356 | style selector | .bastion-console[data-phone-sheet="policy"] .holo-panel[aria-label="Policy levers"], | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/modes.css | 357 | style selector | .bastion-console[data-phone-sheet="scenarios"] .holo-panel[aria-label="Scenarios"] { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/modes.css | 363 | style selector | .bastion-console .bastion-ask { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/modes.css | 371 | style selector | .bastion-console .bastion-nav { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/modes.css | 378 | style selector | .bastion-console .bastion-minimap { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/modes.css | 385 | style selector | .bastion-console.phone-sheet-open .bastion-minimap, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/modes.css | 386 | style selector | .bastion-console.phone-sheet-open .sat-furniture { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/modes.css | 402 | style selector | .bastion-console .bastion-tabs, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/modes.css | 403 | style selector | .bastion-console .bastion-chrome-center, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/modes.css | 405 | style selector | .bastion-tab-music { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/modes.css | 450 | style selector | .bastion-console[data-console-mode="satellite"] .bastion-ask { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/modes.css | 469 | style selector | .bastion-console:has(.sat-shell.is-sheet) .bastion-minimap, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/modes.css | 528 | style selector | .bastion-mode-switch { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/modes.css | 532 | style selector | .bastion-mode-switch button { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/modes.css | 549 | style selector | .bastion-chrome-left { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/modes.css | 650 | style selector | .bastion-console[data-console-mode="satellite"] .ix-now, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/modes.css | 651 | style selector | .bastion-console[data-console-mode="satellite"] .bastion-tele { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/modes.css | 675 | style selector | .bastion-console[data-console-mode="satellite"] .bastion-minimap { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/modes.css | 694 | style selector | .bastion-mode-switch button { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 3 | style selector | .bastion-console[data-console-mode="satellite"] { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 16 | style selector | .bastion-console[data-console-mode="satellite"] .sat-shell { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 34 | style selector | .bastion-console[data-console-mode="satellite"] .sat-shell:not(.is-panel) { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 42 | style selector | .bastion-console[data-console-mode="satellite"] .sat-shell > * { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 46 | style selector | .bastion-console[data-console-mode="satellite"] .sat-rail, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 47 | style selector | .bastion-console[data-console-mode="satellite"] .sat-chips, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 48 | style selector | .bastion-console[data-console-mode="satellite"] .sat-panel, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 49 | style selector | .bastion-console[data-console-mode="satellite"] .sat-timeline, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 50 | style selector | .bastion-console[data-console-mode="satellite"] .sat-furniture, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 51 | style selector | .bastion-console[data-console-mode="satellite"] .sat-age, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 52 | style selector | .bastion-console[data-console-mode="satellite"] .sat-limit, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 53 | style selector | .bastion-console[data-console-mode="satellite"] .sat-warn, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 54 | style selector | .bastion-console[data-console-mode="satellite"] .sat-badge { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 59 | style selector | .bastion-console[data-console-mode="satellite"] .sat-rail { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 77 | style selector | .bastion-console[data-console-mode="satellite"] .sat-rail button { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 86 | style selector | .bastion-console[data-console-mode="satellite"] .sat-chips { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 107 | style selector | .bastion-console[data-console-mode="satellite"] .sat-chips button, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 108 | style selector | .bastion-console[data-console-mode="satellite"] .sat-near { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 115 | style selector | .bastion-console[data-console-mode="satellite"] .sat-near { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 123 | style selector | .bastion-console[data-console-mode="satellite"] .sat-chips button.is-on { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 128 | style selector | .bastion-console[data-console-mode="satellite"] .sat-map { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 136 | style selector | .bastion-console[data-console-mode="satellite"] .sat-map a, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 137 | style selector | .bastion-console[data-console-mode="satellite"] .sat-map button { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 141 | style selector | .bastion-console[data-console-mode="satellite"] .sat-panel { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 160 | style selector | .bastion-console[data-console-mode="satellite"] .sat-panel-head h2, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 161 | style selector | .bastion-console[data-console-mode="satellite"] .sat-empty, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 162 | style selector | .bastion-console[data-console-mode="satellite"] .sat-facts dd, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 163 | style selector | .bastion-console[data-console-mode="satellite"] .sat-layer-list, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 164 | style selector | .bastion-console[data-console-mode="satellite"] .sat-derived { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 168 | style selector | .bastion-console[data-console-mode="satellite"] .sat-facts dt, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 169 | style selector | .bastion-console[data-console-mode="satellite"] .sat-layer-list em { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 173 | style selector | .bastion-console[data-console-mode="satellite"] .sat-timeline { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 194 | style selector | .bastion-console[data-console-mode="satellite"] .sat-legend, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 195 | style selector | .bastion-console[data-console-mode="satellite"] .sat-shell.is-phone .sat-timeline p { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 206 | style selector | .bastion-console[data-console-mode="satellite"] .sat-lane { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 214 | style selector | .bastion-console[data-console-mode="satellite"] .sat-lane-name { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 220 | style selector | .bastion-console[data-console-mode="satellite"] .sat-lane-bars { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 228 | style selector | .bastion-console[data-console-mode="satellite"] .sat-bar { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 242 | style selector | .bastion-console[data-console-mode="satellite"] .sat-lane[data-lane="S2"] .sat-bar { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 246 | style selector | .bastion-console[data-console-mode="satellite"] .sat-bar.is-selected { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 251 | style selector | .bastion-console[data-console-mode="satellite"] .sat-furniture, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 252 | style selector | .bastion-console[data-console-mode="satellite"] .sat-age, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 253 | style selector | .bastion-console[data-console-mode="satellite"] .sat-limit, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 254 | style selector | .bastion-console[data-console-mode="satellite"] .sat-warn, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 255 | style selector | .bastion-console[data-console-mode="satellite"] .sat-badge { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 267 | style selector | .bastion-console[data-console-mode="satellite"] .sat-badge { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 274 | style selector | .bastion-console[data-console-mode="satellite"] .sat-age { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 282 | style selector | .bastion-console[data-console-mode="satellite"] .sat-limit { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 289 | style selector | .bastion-console[data-console-mode="satellite"] .sat-warn { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 296 | style selector | .bastion-console[data-console-mode="satellite"] .sat-furniture { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 307 | style selector | .bastion-console[data-console-mode="satellite"] .sat-furniture a { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 311 | style selector | .bastion-console[data-console-mode="satellite"] .sat-labels { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 319 | style selector | .bastion-console[data-console-mode="satellite"] .sat-label { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 333 | style selector | .bastion-console[data-console-mode="satellite"] .sat-panel-open { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 342 | style selector | .bastion-console[data-console-mode="satellite"] .bastion-nav { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 349 | style selector | .bastion-console[data-console-mode="satellite"]:has(.sat-shell:not(.is-panel)) .bastion-nav { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 353 | style selector | .bastion-console[data-console-mode="satellite"] .ix-now, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 354 | style selector | .bastion-console[data-console-mode="satellite"] .bastion-ask, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 355 | style selector | .bastion-console[data-console-mode="satellite"] .bastion-minimap, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 356 | style selector | .bastion-console[data-console-mode="satellite"] .bastion-tele, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 357 | style selector | .bastion-console[data-console-mode="satellite"] .console-status-bar { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 361 | style selector | .bastion-console[data-console-mode="satellite"] .sat-dates, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 362 | style selector | .bastion-console[data-console-mode="satellite"] .sat-inspector-open { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 367 | style selector | .bastion-console[data-console-mode="satellite"] .sat-shell, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 368 | style selector | .bastion-console[data-console-mode="satellite"] .sat-shell:not(.is-panel) { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 376 | style selector | .bastion-console[data-console-mode="satellite"] .sat-panel { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 387 | style selector | .bastion-console[data-console-mode="satellite"] .bastion-nav { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 392 | style selector | .bastion-console[data-console-mode="satellite"]:has(.sat-shell.is-panel) .bastion-nav { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 398 | style selector | .bastion-console[data-console-mode="satellite"] { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 403 | style selector | .bastion-console[data-console-mode="satellite"] .sat-shell, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 404 | style selector | .bastion-console[data-console-mode="satellite"] .sat-shell:not(.is-panel) { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 413 | style selector | .bastion-console[data-console-mode="satellite"] .sat-rail { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 423 | style selector | .bastion-console[data-console-mode="satellite"] .sat-chips { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 430 | style selector | .bastion-console[data-console-mode="satellite"] .sat-chips button, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 431 | style selector | .bastion-console[data-console-mode="satellite"] .sat-near { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 436 | style selector | .bastion-console[data-console-mode="satellite"] .sat-panel { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 450 | style selector | .bastion-console[data-console-mode="satellite"] .sat-shell[data-sat-snap="peek"] .sat-panel { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 454 | style selector | .bastion-console[data-console-mode="satellite"] .sat-shell[data-sat-snap="full"] .sat-panel { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 458 | style selector | .bastion-console[data-console-mode="satellite"] .sat-snaps { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 464 | style selector | .bastion-console[data-console-mode="satellite"] .sat-snaps button, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 465 | style selector | .bastion-console[data-console-mode="satellite"] .sat-panel-close { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 470 | style selector | .bastion-console[data-console-mode="satellite"] .bastion-nav, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 471 | style selector | .bastion-console[data-console-mode="satellite"]:has(.sat-shell.is-panel) .bastion-nav { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 482 | style selector | .bastion-console[data-console-mode="satellite"] .bastion-nav-btn, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 483 | style selector | .bastion-console[data-console-mode="satellite"] .bastion-nav-compass, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 484 | style selector | .bastion-console[data-console-mode="satellite"] .bastion-nav-mode button { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 489 | style selector | .bastion-console[data-console-mode="satellite"] .sat-shell, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 490 | style selector | .bastion-console[data-console-mode="satellite"] .sat-shell:not(.is-panel) { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 497 | style selector | .bastion-console[data-console-mode="satellite"] .sat-timeline { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 504 | style selector | .bastion-console[data-console-mode="satellite"] .sat-shell.is-phone .sat-timeline p.sat-legend { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 509 | style selector | .bastion-console[data-console-mode="satellite"] .sat-shell[data-sat-snap="half"] .sat-furniture, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 510 | style selector | .bastion-console[data-console-mode="satellite"] .sat-shell[data-sat-snap="full"] .sat-furniture { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 514 | style selector | .bastion-console[data-console-mode="satellite"] .sat-age { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 519 | style selector | .bastion-console[data-console-mode="satellite"] .sat-lane { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 523 | style selector | .bastion-console[data-console-mode="satellite"] .sat-bar { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 528 | style selector | .bastion-console[data-console-mode="satellite"] .sat-furniture { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/styles/satellite.css | 534 | style selector | .bastion-console[data-console-mode="satellite"] .sat-label { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/components/brand/AppHeader.tsx | 17 | comment | * Global BASTION header: 92 px high, wordmark first in reading order at the | Phase C: update or leave. Comments are not user-facing. |
| src/components/brand/AppHeader.tsx | 25 | UI string | <Link href={homeHref} className={styles.home} aria-label="Bastion home"> | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/styles/tokens.css | 2 | comment | * BASTION design tokens. One set, dark and light. | Phase C: update or leave. Comments are not user-facing. |
| src/components/BastionMark.tsx | 1 | comment | /** Bastion mark — a battlement. Same geometry as /bastion-mark.svg. */ | Phase C: update or leave. Comments are not user-facing. |
| src/components/BastionMark.tsx | 2 | code identifier | export default function BastionMark({ | Phase C: rename only if the identifier is user-facing or stored. Internal names can wait. |
| src/app/[topic]/page.tsx | 18 | UI string | return { title: page?.title ?? "Bastion" }; | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/app/[topic]/page.tsx | 29 | code identifier | BASTION | Phase C: rename only if the identifier is user-facing or stored. Internal names can wait. |
| src/app/icon.svg | 1 | asset | <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="Bastion"> | Phase B and C: replace the mark and favicon set. Do not change the live mark in Phase A. |
| src/app/holo.css | 2 | comment | * BASTION hologram design language. | Phase C: update or leave. Comments are not user-facing. |
| src/app/holo.css | 210 | style selector | .holo-panel-body > .bastion-pathogen-rail, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/holo.css | 211 | style selector | .holo-panel-body > .bastion-city-panel, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/holo.css | 233 | style selector | .holo-panel-body .bastion-city-kicker, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/holo.css | 234 | style selector | .holo-panel-body .bastion-city-panel-head .osiris-slideout-close { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/holo.css | 248 | style selector | .holo-panel .bastion-city-title, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/holo.css | 249 | style selector | .holo-panel .bastion-city-sub { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/holo.css | 262 | style selector | .bastion-chrome-left { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/holo.css | 361 | style selector | .bastion-tab-sep { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/holo.css | 372 | style selector | .bastion-tab { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/holo.css | 390 | style selector | .bastion-goto { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/layout.tsx | 24 | route | metadataBase: new URL("https://app.bastionsimulation.com"), | Phase C: add a permanent redirect if the public URL starts with /bastion. Keep data attributions. |
| src/app/layout.tsx | 32 | route | icon: [{ url: "/bastion-mark.svg", type: "image/svg+xml" }], | Phase C: add a permanent redirect if the public URL starts with /bastion. Keep data attributions. |
| src/app/globals.css | 2392 | comment | /* Bastion: stack Map Layers + Pathogen table as adjacent glass panels */ | Phase C: update or leave. Comments are not user-facing. |
| src/app/globals.css | 2393 | style selector | .bastion-left-stack { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 2406 | style selector | .bastion-left-stack > * { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 2410 | style selector | .bastion-pathogen-rail { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 2419 | style selector | .bastion-pathogen-panel { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 2423 | style selector | .bastion-pathogen-disclaimer { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 2434 | style selector | .bastion-pathogen-scroll { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 2438 | style selector | .bastion-pathogen-group { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 2442 | style selector | .bastion-pathogen-row { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 2446 | style selector | .bastion-pathogen-check { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 2455 | style selector | .bastion-pathogen-main { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 2465 | style selector | .bastion-who-blurb { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 2470 | style selector | .bastion-who-summary { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 2479 | style selector | .bastion-who-stats { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 2488 | style selector | .bastion-who-stats li { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 2497 | style selector | .bastion-who-stats strong { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 2503 | style selector | .bastion-who-attr { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 2513 | style selector | .bastion-hospital-footnote { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 2525 | style selector | .bastion-city-panel { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 2539 | style selector | .bastion-city-panel-shifted { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 2543 | style selector | .bastion-city-panel-head { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 2552 | style selector | .bastion-city-kicker { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 2561 | style selector | .bastion-city-title { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 2570 | style selector | .bastion-city-sub { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 2577 | style selector | .bastion-city-panel-body { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 2583 | style selector | .bastion-city-stats { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 2590 | style selector | .bastion-city-stats dt { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 2598 | style selector | .bastion-city-stats dd { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 2606 | style selector | .bastion-city-block { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 2612 | style selector | .bastion-city-stress-row { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 2621 | style selector | .bastion-city-stress-dot { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 2628 | style selector | .bastion-city-stress-meta { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 2634 | style selector | .bastion-city-bar { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 2641 | style selector | .bastion-city-bar-fill { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 2647 | style selector | .bastion-city-pathogen-name { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 2655 | style selector | .bastion-city-pathogen-blurb { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 2664 | style selector | .bastion-aerial-credit { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 2682 | style selector | .bastion-aerial-credit.is-on { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 2686 | style selector | .bastion-city-footnote { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 2696 | style selector | .bastion-city-refocus { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 2710 | style selector | .bastion-city-refocus:hover { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 2714 | style selector | .bastion-focus-cities { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 2719 | style selector | .bastion-focus-cities-hint { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 2727 | style selector | .bastion-stress-drill-btn { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 2732 | style selector | .bastion-city-search { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 2743 | style selector | .bastion-city-search::placeholder { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 2747 | style selector | .bastion-focus-city-list { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 3150 | style selector | .bastion-left-stack, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 3151 | style selector | .bastion-city-panel, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 3267 | comment | /* Console access gate — tactical entry, matches Bastion / Maritime chrome */ | Phase C: update or leave. Comments are not user-facing. |
| src/app/globals.css | 4843 | style selector | .bastion-chrome-center { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 4850 | style selector | .bastion-chrome-right { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 4856 | style selector | .bastion-goto { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 4863 | style selector | .bastion-goto input { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 4877 | style selector | .bastion-goto input::placeholder { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 4881 | style selector | .bastion-goto input:focus { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 4886 | style selector | .bastion-goto-icon { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 4893 | style selector | .bastion-goto-key { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 4906 | style selector | .bastion-goto input:focus ~ .bastion-goto-key { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 4910 | style selector | .bastion-goto-list { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 4924 | style selector | .bastion-goto-list button { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 4942 | style selector | .bastion-goto-list button.on { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 4946 | style selector | .bastion-goto-label { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 4952 | style selector | .bastion-goto-sub { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 4959 | style selector | .bastion-goto-kind { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 4971 | style selector | .bastion-goto-kind.kind-region { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 4976 | style selector | .bastion-goto-kind.kind-country { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 4981 | style selector | .bastion-goto-empty { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 4988 | style selector | .bastion-ask { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 4998 | style selector | .bastion-ask input { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5010 | style selector | .bastion-ask input::placeholder { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5014 | style selector | .bastion-ask input:focus { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5018 | style selector | .bastion-ask-cards { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5032 | style selector | .bastion-ask-card, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5033 | style selector | .bastion-ask-empty, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5034 | style selector | .bastion-ask-note { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5042 | style selector | .bastion-ask-card { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5050 | style selector | .bastion-ask-card.on { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5054 | style selector | .bastion-ask-name { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5059 | style selector | .bastion-ask-type, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5060 | style selector | .bastion-ask-summary, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5061 | style selector | .bastion-ask-empty, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5062 | style selector | .bastion-ask-note { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5068 | style selector | .bastion-ask-figure { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5073 | style selector | .bastion-ask-empty, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5074 | style selector | .bastion-ask-note { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5078 | style selector | .bastion-pin { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5092 | style selector | .bastion-pin-mark { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5105 | style selector | .bastion-pin-mark span { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5109 | style selector | .bastion-pin.on .bastion-pin-mark { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5113 | style selector | .bastion-pin-label { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5125 | style selector | .bastion-tabs { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5131 | style selector | .bastion-tab { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5147 | style selector | .bastion-tab:hover { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5152 | style selector | .bastion-tab-on { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5158 | style selector | .bastion-tab-music { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5162 | style selector | .bastion-tab-briefing { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5168 | style selector | .bastion-tab-briefing:hover, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5169 | style selector | .bastion-tab-briefing.bastion-tab-on { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5175 | style selector | .bastion-tab:not(.bastion-tab-briefing):not(.bastion-tab-music) { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5181 | style selector | .bastion-goto { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5186 | style selector | .bastion-nav { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5206 | style selector | .bastion-nav [data-tip] { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5210 | style selector | .bastion-nav [data-tip]:hover::after, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5211 | style selector | .bastion-nav [data-tip]:focus-visible::after { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5233 | style selector | .bastion-nav-compass { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5241 | style selector | .bastion-nav-compass:active { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5245 | style selector | .bastion-nav-compass:focus-visible { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5249 | style selector | .bastion-nav-compass:hover .bastion-nav-ring { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5253 | style selector | .bastion-nav-ring { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5259 | style selector | .bastion-nav-tick { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5265 | style selector | .bastion-nav-north { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5269 | style selector | .bastion-nav-south { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5273 | style selector | .bastion-nav-n { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5280 | style selector | .bastion-nav-zoom { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5287 | style selector | .bastion-nav-btn { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5302 | style selector | .bastion-nav-btn:hover { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5307 | style selector | .bastion-nav-btn:active { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5311 | style selector | .bastion-nav-btn:focus-visible { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5316 | style selector | .bastion-nav-slider { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5322 | style selector | .bastion-nav-slider input { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5338 | style selector | .bastion-nav-slider input::-webkit-slider-runnable-track { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5344 | style selector | .bastion-nav-slider input::-moz-range-track { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5350 | style selector | .bastion-nav-slider input::-moz-range-progress { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5356 | style selector | .bastion-nav-slider input::-webkit-slider-thumb { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5367 | style selector | .bastion-nav-slider input::-moz-range-thumb { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5375 | style selector | .bastion-nav-rule { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5381 | style selector | .bastion-nav-badge { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5398 | style selector | .bastion-nav-mode { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5407 | style selector | .bastion-nav-mode button { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5420 | style selector | .bastion-nav-mode button.on { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5425 | style selector | .bastion-nav-readout { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5436 | style selector | .bastion-nav-readout-row { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5444 | style selector | .bastion-nav-readout-row b { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5449 | style selector | .bastion-nav-place { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5458 | style selector | .bastion-minimap { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5473 | style selector | .bastion-minimap::after { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5481 | style selector | .bastion-minimap-view { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5490 | style selector | .bastion-minimap-dot { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5502 | style selector | .bastion-toast { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5530 | style selector | .bastion-map-tip { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5550 | style selector | .bastion-map-tip strong { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5556 | style selector | .bastion-map-tip span { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5569 | style selector | .bastion-brief { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5583 | style selector | .bastion-brief-frame { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5593 | style selector | .bastion-brief-head { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5602 | style selector | .bastion-brief-kicker { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5609 | style selector | .bastion-brief-title { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5619 | style selector | .bastion-brief-sub { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5625 | style selector | .bastion-brief-sub b { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5630 | style selector | .bastion-brief-chips { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5636 | style selector | .bastion-brief-chip { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5648 | style selector | .bastion-brief-chip.is-paused { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5653 | style selector | .bastion-brief-body { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5663 | style selector | .bastion-brief-grid { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5670 | style selector | .bastion-brief-col { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5677 | style selector | .bastion-brief-card { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5685 | style selector | .bastion-brief-card h2 { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5698 | style selector | .bastion-brief-card h2 i { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5704 | style selector | .bastion-brief-card p { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5710 | style selector | .bastion-brief-card p:last-child { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5714 | style selector | .bastion-brief-card b { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5719 | style selector | .bastion-brief-card em { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5726 | style selector | .bastion-brief-dim { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5730 | style selector | .bastion-brief-note { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5735 | style selector | .bastion-brief-list { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5743 | style selector | .bastion-brief-list li { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5749 | style selector | .bastion-brief-list li::before { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5756 | style selector | .bastion-brief-list.is-cannot li::before { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5761 | style selector | .bastion-brief-list.is-fail li::before { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5766 | style selector | .bastion-brief-list li.is-event::before { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5773 | style selector | .bastion-brief-obj { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5780 | style selector | .bastion-brief-obj li { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5793 | style selector | .bastion-brief-obj li:first-child { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5797 | style selector | .bastion-brief-obj li::before { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5813 | style selector | .bastion-brief-obj-text { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5818 | style selector | .bastion-brief-pts { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5824 | style selector | .bastion-brief-pts::after { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5829 | style selector | .bastion-brief-status { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5838 | style selector | .bastion-brief-status.is-met, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5839 | style selector | .bastion-brief-status.is-on_track { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5843 | style selector | .bastion-brief-status.is-at_risk { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5847 | style selector | .bastion-brief-status.is-failed { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5851 | style selector | .bastion-brief-live { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5860 | style selector | .bastion-brief-live.is-fail { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5865 | style selector | .bastion-brief-phases { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5871 | style selector | .bastion-brief-phases li { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5880 | style selector | .bastion-brief-phase-days { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5889 | style selector | .bastion-brief-res-row { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5896 | style selector | .bastion-brief-res-text p { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5900 | style selector | .bastion-brief-stats { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5906 | style selector | .bastion-brief-stats > div { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5913 | style selector | .bastion-brief-stats strong { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5921 | style selector | .bastion-brief-stats span { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5928 | style selector | .bastion-brief-ctl-grid { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5934 | style selector | .bastion-brief-ctl-group h3 { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5944 | style selector | .bastion-brief-ctl-group { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5955 | style selector | .bastion-brief-ctl-group h3 { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5959 | style selector | .bastion-brief-ctl-row { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5963 | style selector | .bastion-brief kbd { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5975 | style selector | .bastion-brief-foot { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5983 | style selector | .bastion-brief-foot-note { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5989 | style selector | .bastion-brief-foot-esc { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 5994 | style selector | .bastion-brief-btn { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6009 | style selector | .bastion-brief-btn:hover { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6013 | style selector | .bastion-brief-btn:active { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6017 | style selector | .bastion-brief-btn.is-primary { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6025 | style selector | .bastion-brief-btn.is-primary:hover { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6029 | style selector | .bastion-brief-btn:focus-visible { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6035 | style selector | .bastion-brief-grid { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6038 | style selector | .bastion-brief-ctl-grid { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6045 | style selector | .bastion-brief-frame { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6048 | style selector | .bastion-brief-title { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6052 | style selector | .bastion-brief-head { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6055 | style selector | .bastion-brief-body { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6059 | style selector | .bastion-brief-grid, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6060 | style selector | .bastion-brief-col { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6063 | style selector | .bastion-brief-card { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6066 | style selector | .bastion-brief-card h2 { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6069 | style selector | .bastion-brief-card p, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6070 | style selector | .bastion-brief-list, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6071 | style selector | .bastion-brief-obj li, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6072 | style selector | .bastion-brief-phases li { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6076 | style selector | .bastion-brief-obj li { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6080 | style selector | .bastion-brief-stats > div { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6083 | style selector | .bastion-brief-stats strong { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6086 | style selector | .bastion-brief-btn.is-primary { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6089 | style selector | .bastion-brief-foot { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6095 | style selector | .bastion-brief-res-row { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6101 | style selector | .bastion-brief-frame { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6104 | style selector | .bastion-brief-head { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6108 | style selector | .bastion-brief-title { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6111 | style selector | .bastion-brief-grid, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6112 | style selector | .bastion-brief-ctl-grid { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6115 | style selector | .bastion-brief-foot-note, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6116 | style selector | .bastion-brief-foot-esc { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6119 | style selector | .bastion-brief-foot { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6125 | style selector | .bastion-brief { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6131 | style selector | .bastion-tele { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6154 | style selector | .bastion-tele-gauge { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6160 | style selector | .bastion-tele-track { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6166 | style selector | .bastion-tele-arc { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6172 | style selector | .bastion-tele-label, | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6173 | style selector | .bastion-tele-unit { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6181 | style selector | .bastion-tele-value { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6188 | style selector | .bastion-tele-disc { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6195 | style selector | .bastion-tele-disc.is-faint { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6200 | style selector | .bastion-tele-spoke { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6206 | style selector | .bastion-tele-north { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6213 | style selector | .bastion-tele-n { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6220 | style selector | .bastion-tele-dot { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6226 | style selector | .bastion-tele-dot.is-ok { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6230 | style selector | .bastion-tele-dot.is-warn { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6234 | style selector | .bastion-tele-dot.is-hot { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6238 | style selector | .bastion-tele-clock { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6245 | style selector | .bastion-tele-time { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6253 | style selector | .bastion-tele-plus { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6259 | style selector | .bastion-tele-day { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6267 | style selector | .bastion-tele-hms { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6275 | style selector | .bastion-tele-sub { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6288 | style selector | .bastion-tele-sub span + span::before { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6294 | style selector | .bastion-tele-paused { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6298 | style selector | .bastion-tele-progress { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6309 | style selector | .bastion-tele-progress i { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6317 | style selector | .bastion-tele-gauge { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6320 | style selector | .bastion-tele { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/globals.css | 6326 | style selector | .bastion-tele { | Leave in Phase A. A class rename is optional and must not change layout. |
| src/app/page.tsx | 10 | UI string | title: { absolute: "Bastion" }, | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/app/api/auth/ledger/route.ts | 14 | UI string | "content-disposition": 'attachment; filename="bastion.xlsx"', | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/app/api/tiles/optical/[provider]/[date]/[z]/[x]/[y]/route.ts | 31 | UI string | "X-Bastion-Tile": result.cache, | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/app/api/tiles/optical/[provider]/[date]/[z]/[x]/[y]/route.ts | 32 | UI string | ...(result.acquired ? { "X-Bastion-Acquired": result.acquired } : {}), | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
| src/app/api/tiles/gibs/[layer]/[date]/[z]/[x]/[y]/route.ts | 34 | UI string | "X-Bastion-Tile": result.cache, | Phase C: read the new name from src/copy/brand.ts. Do not change in Phase A. |
