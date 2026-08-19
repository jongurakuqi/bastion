# Pattern Inheritance — Maritime → ICBM

How Environment B (ICBM) is built **on top of** Environment A (Maritime) without mixing the products.

## Intent

Build Software A (Maritime supply-chain console).  
Then build Software B (ICBM wargame) by **reusing A’s UI grammar and interaction patterns**, in a **totally separate Origin + Vercel environment**.

This is intentional product leverage — not a monorepo deploy.

## Patterns inherited (interference / inheritance logic)

1. **Operational picture first** — full-bleed map, HUD overlays, not a dashboard of cards.
2. **MapLibre as the canvas** — style once; live layers via GeoJSON `setData` (no React re-render per frame).
3. **2D / 3D mode** — mercator chart vs globe projection toggle (same operator mental model).
4. **C2 chrome** — header brand + side inspector + bottom status + time control.
5. **Pick → inspect → act** — click entity → panel → command (in ICBM: launcher → aim → launch).
6. **Dark technical typography** — mono labels, restrained accent color, low-noise panels.
7. **High-zoom depth** — street-level basemap when the operator drills in.

## Domain that stays in B only

- Sim clock / time scale
- Ballistic trajectory kernel
- Arsenals / launchers / scenarios
- Nation-colored arcs (USA blue / RUS red / …)
- Unclassified / non-targeting framing

## Domain that stays in A only

- AIS / vessels, ports, chokepoints, OFAC, trade, maritime APIs
- Globe maritime fleet UX
- Oraculum / markets drawers (if present on A)

## Engineering practice

- Develop A and B in **separate folders / Origin repos**.
- When B needs a maritime UI idea, **port the pattern** into B’s `components/wargame` + CSS — do not import A at runtime.
- Never point one Vercel project at both repos.
- Never push B commits into `stellar-maritime`.

## References

- Live A: https://stellar-jongurakuqis-projects.vercel.app/?lat=54.3028&lon=22.2830&zoom=1.91
- Origin A: https://cursor.com/codebase/stellar-1/stellar-maritime
- Origin B: https://cursor.com/codebase/stellar-1/stellar-strategic-forces
