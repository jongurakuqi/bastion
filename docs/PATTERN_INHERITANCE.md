# Pattern Inheritance — Maritime → Pandemic Preparedness

Environment B reuses Maritime’s **UI grammar** in a separate Origin/Vercel home.

## Inherited (chrome parity)

1. Full-bleed MapLibre operational picture  
2. Imperative GeoJSON `setData` (no per-frame React)  
3. 2D / 3D projection toggle  
4. **Maritime console chrome**: `stellar-console-header` (CSS class retained for parity) · left `osiris-layer-rail` + Bastion `PathogenTable` · right `osiris-tool-strip` + `osiris-slideout` · `console-status-bar`  
5. Pick → inspect → act (regions / hospitals)  
6. Teal accent tokens (`--accent`) — same palette as Maritime  

## B-only domain

**Bastion** product: SEIR epidemic state, pathogen catalog, hospitals (global sample + surge), MCM logistics, WHO-aligned context, policy drills — **civilian preparedness**. Slideouts carry Map (view + sim clock + WHO blurb), Regions, Hospitals, Policy, Scenarios instead of ships/ports/OFAC.

## Forbidden in B

Biological warfare framing, pathogen weaponization, attack planning, agent design/synthesis. No ICBM / nuclear / WMD content.

## Practice

Port patterns into `components/preparedness` — do not import Maritime at runtime. Never share Origin repos or Vercel projects.
