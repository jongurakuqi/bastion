# Dashboard report

Status: usable locally. Built in this session on 27 November 2026 after the background agents died. No commit, no deploy.

## What works

Route `/dashboard` (public). Header, resume strip, five tabs with counts, search, filters, sort, cards, save with a 10-second undo, URL state, canvas globe with land dots, hover that replaces rather than queues, selection lock, amber importation arcs, parameter tiles, computed baseline (peak day 84, peak infectious 20 percent, attack rate 95 percent for the Singapore drill), point-exposure onset curve with no routes for Sverdlovsk, Open briefing and Continue run hand off to `/console?s=&seed=&day=`. Sound toggle is silent (no licensed score). Landing buttons go to `/dashboard`.

Eight historical scenarios ship as Confirmed, each value sourced. Measles in Samoa 2019 is left out: no published whole-population susceptible share was retrieved. See `src/lib/scenarios/historical.ts`.

## Checks (27 Nov 2026, 15:37 CET)

`npx tsc --noEmit` exit 0. `npx eslint` on the dashboard files exit 0. `dashboard-logic-check`, `dashboard-model-check`, and the five existing checks all exit 0 with `"ok": true`. Curl: `/`, `/dashboard`, `/dashboard?tab=historical&sel=sverdlovsk-anthrax-1979`, `/console` all 200. Headless Chrome showed land dots (`data-land-dots="main:2444"`), the Singapore arcs, and the Sverdlovsk onset panel.

## Stubbed

Crowd rendering in the console is still unseeded (four `Math.random` calls). The globe drag frame time was not measured in a real browser this turn; the projection and inertia functions are covered by `dashboard-logic-check`.
