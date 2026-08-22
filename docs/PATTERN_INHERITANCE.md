# Pattern Inheritance — Maritime → Pandemic Preparedness

Environment B reuses Maritime’s **UI grammar** in a separate Origin/Vercel home.

## Inherited

1. Full-bleed MapLibre operational picture  
2. Imperative GeoJSON `setData` (no per-frame React)  
3. 2D / 3D projection toggle  
4. C2 chrome: header · side panels · time control · status bar  
5. Pick → inspect → act  
6. Dark mono HUD  

## B-only domain

SEIR epidemic state, hospitals, MCM logistics, policy drills — **civilian preparedness**.

## Forbidden in B

Biological warfare framing, pathogen weaponization, attack planning, agent design/synthesis.

## Practice

Port patterns into `components/preparedness` — do not import Maritime at runtime. Never share Origin repos or Vercel projects.
