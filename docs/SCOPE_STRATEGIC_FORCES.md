# Scope — Stellar Strategic Forces Simulator

**Status:** Active development (`main`)  
**Audience:** Analysts, educators, media, policy researchers  
**Classification posture:** Unclassified only · open sources · illustrative scenarios

---

## Problem

Nuclear risk is the dominant strategic anxiety, but most public tools are either effects calculators (blast rings) or entertainment games. There is little browser-native **trajectory / force-posture** software with a professional C2 UX.

## Solution

A MapLibre-based **ballistic missile wargame** that reuses Stellar Maritime’s console craft:

- Globe + chart (2D/3D)
- Imperative high-FPS map updates
- Dense but readable HUD
- Scenario load / sandbox fire / inspect entity

## Functional scope

| Area | Capability |
|------|------------|
| Physics | Great-circle ground track, range-scaled apogee/flight time, boost/coast/terminal phases |
| Forces | Public ICBM/SLBM types; silo fields, SSBN bases, bomber bases, mobile TELs |
| Interaction | Pick launcher → aim → launch; pick in-flight missile; time scale 1× → 1 hr/s |
| Visualization | Nation-colored arcs; impacts; MIRV footprint (terminal) |
| Map | CARTO dark_nolabels + small vector country labels; street detail at high zoom |
| Epistemics | On-screen disclaimer; ocean / illustrative aim points in demos |

## Non-goals

- Operational targeting or target lists against real populated sites as product intent
- Live nuclear submarine positions
- Classified CEP / yield / warhead design data
- Claiming DoD accreditation

## Relationship to Maritime Stellar

Maritime remains a **separate Vercel environment** on branch `maritime` (see [PLATFORM_SPLIT.md](./PLATFORM_SPLIT.md)). ICBM borrows patterns, not product surface.

## Monetization posture (product note)

Sell as strategic-stability / education / media viz SaaS — not as classified planning software. See conversation notes: think tanks, universities, media licenses, grants.

## Changelog snapshot (Aug 2026)

- Pivot root `/` to wargame; delete maritime surface from `main`
- Freeze maritime at `2b4b1c0` on branch `maritime` + worktree `../stellar-maritime`
- Nation color system (USA blue / RUS red)
- Combinatorial scenarios; street-detail basemap; 2D/3D toggle
- Professional briefing HUD language
