# Bastion

Pandemic preparedness simulation. One console, on a live globe: how an outbreak spreads, what it does to hospitals, and what a policy change does to the curve.

**Live:** [bastionsimulationplatform.vercel.app](https://bastionsimulationplatform.vercel.app)

<p align="center">
  <img src="docs/brand/bastion-lockup-dark.png" alt="Bastion" width="420">
</p>

This repository is Bastion only. It is the record of the product: the simulator, the site, the mark, and the pictures.

## Pictures

<table>
  <tr>
    <td width="50%"><img src="docs/showcase/bastion-01.jpg" alt="Cover: rehearse the outbreak before it happens"></td>
    <td width="50%"><img src="docs/showcase/bastion-02.jpg" alt="A live picture of how it spreads"></td>
  </tr>
  <tr>
    <td><img src="docs/showcase/bastion-03.jpg" alt="From the globe to the street"></td>
    <td><img src="docs/showcase/bastion-04.jpg" alt="Hospital capacity under stress"></td>
  </tr>
</table>

<img src="docs/showcase/bastion-05.jpg" alt="Change a policy lever and watch the curve move" width="50%">

The same set as a PDF: [docs/showcase/bastion-showcase.pdf](docs/showcase/bastion-showcase.pdf).

### The console

The globe, a city under surge, hospital stress, and the policy levers.

| Globe | City |
| --- | --- |
| <img src="marketing/shots/global.jpg" alt="Global incidence on the globe"> | <img src="marketing/shots/city.jpg" alt="City view with mobility corridors"> |
| **Hospitals** | **Policy** |
| <img src="marketing/shots/hospitals.jpg" alt="Hospital layer"> | <img src="marketing/shots/policy.jpg" alt="Policy levers"> |

## What it does

- Spread is a small SEIR model across connected regions. Time can run from a minute per second up to a day per second.
- Twenty natural and historical disease profiles. They are educational parameters (R₀, severity, speed). They are not a plan for making or spreading anything.
- A global hospital sample, about 3,800 facilities, clustered on the map, plus the scenario hospitals whose bed stress moves with the wave.
- Sixteen major cities. Fly into one and the view drops to street level, with district mobility drawn on top.
- Policy levers and a stress drill, so a decision can be tried in the simulator first.
- A simple public site in front of the console. More is less: the page introduces the product, and the console is the product.

Open the console at [/console](https://bastionsimulationplatform.vercel.app/console). The landing page is [/](https://bastionsimulationplatform.vercel.app/).

## Mark

<p>
  <img src="docs/brand/bastion-mark-transparent.png" alt="Bastion battlement mark" width="96">
  <img src="docs/brand/bastion-logo-square.png" alt="Bastion square mark" width="96">
</p>

A battlement. Three merlons on a base, teal, no extra strokes, so it still reads at the size of a browser tab. Source files are `public/bastion-mark.svg` and `src/components/BastionMark.tsx`. The rest of the kit is in [docs/brand](docs/brand).

## Stack

Next.js 16, React 19, TypeScript, MapLibre GL. The map is a dark globe. Outbreak dots update in place while the clock runs, instead of rebuilding the map on every tick.

```bash
npm install
npm run dev
```

Then open [http://localhost:3000](http://localhost:3000).

## Data, and what it is not

Hospitals ship as `public/data/hospitals.geojson` (rebuild with `node scripts/build-hospitals.mjs`). It is a metro-anchored sample so the globe stays fast. It is not a claim that every hospital on Earth is in the file.

Disease numbers in `src/lib/preparedness/pathogens.ts` are ballpark figures from the public literature, for teaching. Historical names (smallpox, anthrax) are disease profiles only.

WHO context in `src/lib/preparedness/who-context.ts` is a curated snapshot of public themes, not a live feed.

This is a civilian preparedness simulator. It is not for weapons, attack planning, or synthesis.

## More of the record

- [Development history](docs/DEVELOPMENT_HISTORY.md)
- [How this product was split onto its own host](docs/PLATFORM_SPLIT.md)
- [Scope](docs/SCOPE_STRATEGIC_FORCES.md)
