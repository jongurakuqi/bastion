# BASTION dossier

Raw verified facts for a later research paper. Not a polished document.

Source tree: `origin/main` at commit `e1b5f83` (`e1b5f839e98f0ce502a25e1ffb18ab0e6656ab58`).
Audit date: 21 December 2026.
Package: `bastion` version `0.1.0` [package.json].

Status tags used in this file: BUILT, PARTIAL, PLANNED, NOT FOUND.

Evidence format: [file path : function/component] or [git].

---

## 1. ONE-PARAGRAPH DESCRIPTION

Bastion is a browser pandemic-preparedness console. A user opens a dark MapLibre globe, watches an educational SEIR-lite outbreak in eight metro regions, inspects hospital and ICU stress, and changes distancing, school closure, travel reduction, and a medical-countermeasure campaign rate. The product name is Bastion. The tagline is "Pandemic Preparedness Console". [src/lib/brand.ts : BRAND] [README.md] [src/app/page.tsx : LandingPage] BUILT

The landing page says: "Bastion is a pandemic preparedness simulator. Model spread, stress-test hospitals, and try policy levers on a live 3D globe". [src/app/page.tsx : LandingPage] BUILT

The repository states that this is a civilian preparedness simulator and that it is not for weapons, attack planning, or synthesis. [README.md] BUILT

---

## 2. USERS AND PURPOSE

Named user roles such as public-health planner, student, or consultancy are NOT FOUND in code, UI text, README, or comments.

Purpose text that does exist:

| Statement | Evidence |
| --- | --- |
| Civilian epidemic modeling for education and policy drills | [src/lib/brand.ts : BRAND] |
| Educational / policy-drill model. Not for bioweapon or attack planning. | [src/lib/preparedness/types.ts] |
| Civilian education and policy drills only | [docs/SCOPE_STRATEGIC_FORCES.md] |
| Rehearse the outbreak before it happens | [src/app/page.tsx : LandingPage] |
| Educational models, not medical guidance | [src/app/page.tsx : LandingPage footer] |
| Built for desktop | [src/app/page.tsx : LandingPage] |
| Clinical decision support is a non-goal | [docs/SCOPE_STRATEGIC_FORCES.md] |

Decisions a user can make in the running console:

| Decision | Evidence | Status |
| --- | --- | --- |
| Launch the console from the landing page | [src/app/page.tsx : LandingPage] | BUILT |
| Pick a pathogen as the primary SEIR driver | [src/components/preparedness/PathogenTable.tsx : PathogenTable] [src/components/preparedness/PreparednessShell.tsx : setActivePathogen] | BUILT |
| Pick one of four scenarios | [src/components/preparedness/ScenarioPicker.tsx : ScenarioPicker] | BUILT |
| Change distancing, travel reduction, campaign rate, school closure | [src/components/preparedness/PolicyPanel.tsx : PolicyPanel] | BUILT |
| Play, pause, reset, and change time scale | [src/components/preparedness/TimeControl.tsx : TimeControl] | BUILT |
| Run a New York hospital stress drill | [src/components/preparedness/PreparednessShell.tsx : runStressDrill] | BUILT |
| Inspect regions, scenario hospitals, and 16 cities | [src/components/preparedness/PreparednessShell.tsx : PreparednessShell] | BUILT |
| Toggle map layers | [src/components/preparedness/LayerRail.tsx : LayerRail] | BUILT |
| Switch 2D map and 3D globe | [src/components/preparedness/ViewModeToggle.tsx : ViewModeToggle] | BUILT |

---

## 3. SCENARIOS

No scenario stores a duration in days. Duration: NOT FOUND. [src/lib/preparedness/scenarios.ts : baseScenario] [src/lib/preparedness/types.ts : Scenario]

Pathogen is not stored on the scenario builders. Console load applies `covid19`. A later pathogen pick overwrites beta, sigma, gamma, and ifr. [src/components/preparedness/PreparednessShell.tsx : PreparednessShell] [src/lib/preparedness/pathogens.ts : applyPathogenToScenario]

All four scenarios share the same eight SEIR regions, eight hospitals, and four supply nodes. [src/lib/preparedness/scenarios.ts : baseScenario]

Before a pathogen is applied, shared SEIR defaults are beta 0.45, sigma 0.2, gamma 0.12, ifr 0.004. [src/lib/preparedness/scenarios.ts : baseScenario]

`t0Utc` is set to `new Date().toISOString()` when a scenario is built. [src/lib/preparedness/scenarios.ts : baseScenario] The clock and integrator do not read `t0Utc`. NOT FOUND as a used field. [src/lib/preparedness/sim-clock.ts] [src/lib/preparedness/world-state.ts : snapshotAt]

| scenario | cities / regions | pathogen | duration (days) | starting conditions | file |
| --- | --- | --- | --- | --- | --- |
| import_wave / "Importation wave - multi-city" | Shared REGIONS: nyc, lon, par, ber, sgp, nbo, sao, tyo. Seeds: Singapore day 0, 220 exposed; London day 2, 180; New York day 4, 200 | Not fixed on the builder. Console default covid19 | NOT FOUND | distancing 0.15, schoolClosed false, travelReduction 0.05, campaignRate 0.0005 | [src/lib/preparedness/scenarios.ts : demoImportationWave] |
| hospital_surge / "Hospital surge stress test" | Same 8 regions. Seed: New York day 0, 4500 exposed | Not fixed on the builder. Stress drill keeps the active pathogen | NOT FOUND | distancing 0.2, schoolClosed false, travelReduction 0.1, campaignRate 0.001 | [src/lib/preparedness/scenarios.ts : demoHospitalSurge] [src/components/preparedness/PreparednessShell.tsx : runStressDrill] |
| policy_drill / "Policy drill - strong NPIs + campaign" | Same 8 regions. Seeds: Paris day 0, 60; Berlin day 2, 40 | Not fixed on the builder | NOT FOUND | distancing 0.7, schoolClosed true, travelReduction 0.55, campaignRate 0.008 | [src/lib/preparedness/scenarios.ts : demoPolicyDrill] |
| sandbox / "Sandbox - no active seeds" | Same 8 regions. Seeds: empty array | Not fixed on the builder | NOT FOUND | distancing 0, schoolClosed false, travelReduction 0, campaignRate 0 | [src/lib/preparedness/scenarios.ts : blankPreparedness] |

Sandbox description text: "Empty civilian sandbox. Adjust policy levers; add seeds via scenario picker presets." [src/lib/preparedness/scenarios.ts : blankPreparedness] The picker has no seed editor. [src/components/preparedness/ScenarioPicker.tsx : ScenarioPicker] Seed editing: NOT FOUND. PARTIAL

### Shared SEIR regions

| id | name | country | lat | lng | population | connectivity | file |
| --- | --- | --- | --- | --- | --- | --- | --- |
| nyc | New York Metro | USA | 40.71 | -74.0 | 19000000 | 0.95 | [src/lib/preparedness/scenarios.ts : REGIONS] |
| lon | London | GBR | 51.51 | -0.13 | 14000000 | 0.92 | [src/lib/preparedness/scenarios.ts : REGIONS] |
| par | Paris | FRA | 48.86 | 2.35 | 12000000 | 0.88 | [src/lib/preparedness/scenarios.ts : REGIONS] |
| ber | Berlin | DEU | 52.52 | 13.41 | 6000000 | 0.8 | [src/lib/preparedness/scenarios.ts : REGIONS] |
| sgp | Singapore | SGP | 1.35 | 103.82 | 5900000 | 0.97 | [src/lib/preparedness/scenarios.ts : REGIONS] |
| nbo | Nairobi | KEN | -1.29 | 36.82 | 5000000 | 0.7 | [src/lib/preparedness/scenarios.ts : REGIONS] |
| sao | Sao Paulo | BRA | -23.55 | -46.63 | 22000000 | 0.85 | [src/lib/preparedness/scenarios.ts : REGIONS] |
| tyo | Tokyo | JPN | 35.68 | 139.76 | 37000000 | 0.9 | [src/lib/preparedness/scenarios.ts : REGIONS] |

Source spelling of Sao Paulo is "São Paulo". [src/lib/preparedness/scenarios.ts : REGIONS]

### Map cities (not all are SEIR regions)

| id | name | countryCode | population | mobilityIndex | scenarioRegionId | file |
| --- | --- | --- | --- | --- | --- | --- |
| city_nyc | New York | USA | 19000000 | 0.95 | nyc | [src/lib/preparedness/major-cities.ts : MAJOR_CITIES] |
| city_lon | London | GBR | 14000000 | 0.92 | lon | [src/lib/preparedness/major-cities.ts : MAJOR_CITIES] |
| city_par | Paris | FRA | 12000000 | 0.88 | par | [src/lib/preparedness/major-cities.ts : MAJOR_CITIES] |
| city_ber | Berlin | DEU | 6000000 | 0.8 | ber | [src/lib/preparedness/major-cities.ts : MAJOR_CITIES] |
| city_sgp | Singapore | SGP | 5900000 | 0.97 | sgp | [src/lib/preparedness/major-cities.ts : MAJOR_CITIES] |
| city_nbo | Nairobi | KEN | 5000000 | 0.7 | nbo | [src/lib/preparedness/major-cities.ts : MAJOR_CITIES] |
| city_sao | Sao Paulo | BRA | 22000000 | 0.85 | sao | [src/lib/preparedness/major-cities.ts : MAJOR_CITIES] |
| city_tyo | Tokyo | JPN | 37000000 | 0.9 | tyo | [src/lib/preparedness/major-cities.ts : MAJOR_CITIES] |
| city_del | Delhi | IND | 32000000 | 0.88 | absent | [src/lib/preparedness/major-cities.ts : MAJOR_CITIES] |
| city_sh | Shanghai | CHN | 28000000 | 0.9 | absent | [src/lib/preparedness/major-cities.ts : MAJOR_CITIES] |
| city_lag | Lagos | NGA | 21000000 | 0.82 | absent | [src/lib/preparedness/major-cities.ts : MAJOR_CITIES] |
| city_mex | Mexico City | MEX | 22000000 | 0.84 | absent | [src/lib/preparedness/major-cities.ts : MAJOR_CITIES] |
| city_cai | Cairo | EGY | 22000000 | 0.78 | absent | [src/lib/preparedness/major-cities.ts : MAJOR_CITIES] |
| city_syd | Sydney | AUS | 5300000 | 0.76 | absent | [src/lib/preparedness/major-cities.ts : MAJOR_CITIES] |
| city_ist | Istanbul | TUR | 16000000 | 0.83 | absent | [src/lib/preparedness/major-cities.ts : MAJOR_CITIES] |
| city_jnb | Johannesburg | ZAF | 5600000 | 0.72 | absent | [src/lib/preparedness/major-cities.ts : MAJOR_CITIES] |

City count: 16. [src/lib/preparedness/major-cities.ts : MAJOR_CITIES] BUILT
Cities linked to a SEIR region: 8. Cities without scenarioRegionId: 8. [src/lib/preparedness/major-cities.ts : MAJOR_CITIES] PARTIAL

---

## 4. PATHOGENS

Catalog size: 20. Default id: `covid19`. [src/lib/preparedness/pathogens.ts : PATHOGENS] [src/lib/preparedness/pathogens.ts : DEFAULT_PATHOGEN_ID] BUILT

Named fields incubation period and infectious period: NOT FOUND. The coded SEIR fields are beta, sigma, gamma, ifr. [src/lib/preparedness/pathogens.ts : PathogenProfile]

File comment: parameters are ballpark public-literature ranges for teaching only. [src/lib/preparedness/pathogens.ts]

| pathogen | parameter | value | file |
| --- | --- | --- | --- |
| covid19 / COVID-19 (SARS-CoV-2) | category | respiratory | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| covid19 | r0Range | [1.5, 5] | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| covid19 | cfrBallpark | 0.005 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| covid19 | beta | 0.45 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| covid19 | sigma | 0.25 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| covid19 | gamma | 0.14 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| covid19 | ifr | 0.004 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| covid19 | whoContextId | covid19 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| influenza_seasonal / Seasonal influenza | category | respiratory | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| influenza_seasonal | r0Range | [1.1, 1.8] | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| influenza_seasonal | cfrBallpark | 0.001 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| influenza_seasonal | beta | 0.32 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| influenza_seasonal | sigma | 0.4 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| influenza_seasonal | gamma | 0.25 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| influenza_seasonal | ifr | 0.001 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| influenza_seasonal | whoContextId | influenza | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| influenza_pandemic / Pandemic influenza (illustrative) | category | respiratory | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| influenza_pandemic | r0Range | [1.5, 2.5] | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| influenza_pandemic | cfrBallpark | 0.01 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| influenza_pandemic | beta | 0.5 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| influenza_pandemic | sigma | 0.35 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| influenza_pandemic | gamma | 0.2 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| influenza_pandemic | ifr | 0.01 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| influenza_pandemic | whoContextId | influenza | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| measles / Measles | category | vaccine_preventable | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| measles | r0Range | [12, 18] | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| measles | cfrBallpark | 0.002 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| measles | beta | 1.2 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| measles | sigma | 0.12 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| measles | gamma | 0.14 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| measles | ifr | 0.002 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| measles | whoContextId | measles | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| pertussis / Pertussis (whooping cough) | category | vaccine_preventable | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| pertussis | r0Range | [5, 17] | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| pertussis | cfrBallpark | 0.004 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| pertussis | beta | 0.7 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| pertussis | sigma | 0.1 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| pertussis | gamma | 0.08 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| pertussis | ifr | 0.004 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| pertussis | whoContextId | absent | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| polio / Poliomyelitis | category | vaccine_preventable | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| polio | r0Range | [5, 7] | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| polio | cfrBallpark | 0.05 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| polio | beta | 0.55 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| polio | sigma | 0.1 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| polio | gamma | 0.1 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| polio | ifr | 0.02 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| polio | whoContextId | polio | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| ebola / Ebola virus disease | category | hemorrhagic | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| ebola | r0Range | [1.5, 2.5] | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| ebola | cfrBallpark | 0.5 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| ebola | beta | 0.35 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| ebola | sigma | 0.12 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| ebola | gamma | 0.1 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| ebola | ifr | 0.4 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| ebola | whoContextId | ebola | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| marburg / Marburg virus disease | category | hemorrhagic | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| marburg | r0Range | [1.2, 1.8] | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| marburg | cfrBallpark | 0.5 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| marburg | beta | 0.28 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| marburg | sigma | 0.12 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| marburg | gamma | 0.1 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| marburg | ifr | 0.45 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| marburg | whoContextId | absent | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| cholera / Cholera | category | enteric | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| cholera | r0Range | [1.5, 4] | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| cholera | cfrBallpark | 0.01 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| cholera | beta | 0.4 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| cholera | sigma | 0.5 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| cholera | gamma | 0.3 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| cholera | ifr | 0.01 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| cholera | whoContextId | cholera | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| typhoid / Typhoid fever | category | enteric | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| typhoid | r0Range | [1.5, 3] | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| typhoid | cfrBallpark | 0.01 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| typhoid | beta | 0.3 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| typhoid | sigma | 0.14 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| typhoid | gamma | 0.08 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| typhoid | ifr | 0.01 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| typhoid | whoContextId | absent | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| tuberculosis / Tuberculosis | category | mycobacterial | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| tuberculosis | r0Range | [0.5, 2] | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| tuberculosis | cfrBallpark | 0.15 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| tuberculosis | beta | 0.18 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| tuberculosis | sigma | 0.02 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| tuberculosis | gamma | 0.01 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| tuberculosis | ifr | 0.12 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| tuberculosis | whoContextId | tuberculosis | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| meningococcal / Meningococcal disease | category | vaccine_preventable | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| meningococcal | r0Range | [1.2, 1.5] | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| meningococcal | cfrBallpark | 0.1 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| meningococcal | beta | 0.25 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| meningococcal | sigma | 0.25 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| meningococcal | gamma | 0.2 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| meningococcal | ifr | 0.08 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| meningococcal | whoContextId | absent | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| yellow_fever / Yellow fever | category | vector_borne | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| yellow_fever | r0Range | [1.5, 5] | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| yellow_fever | cfrBallpark | 0.2 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| yellow_fever | beta | 0.4 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| yellow_fever | sigma | 0.2 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| yellow_fever | gamma | 0.14 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| yellow_fever | ifr | 0.15 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| yellow_fever | whoContextId | yellow_fever | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| dengue / Dengue | category | vector_borne | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| dengue | r0Range | [1.5, 4] | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| dengue | cfrBallpark | 0.01 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| dengue | beta | 0.38 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| dengue | sigma | 0.2 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| dengue | gamma | 0.14 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| dengue | ifr | 0.005 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| dengue | whoContextId | dengue | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| malaria / Malaria | category | vector_borne | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| malaria | r0Range | [1, 3] | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| malaria | cfrBallpark | 0.003 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| malaria | beta | 0.22 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| malaria | sigma | 0.08 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| malaria | gamma | 0.05 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| malaria | ifr | 0.003 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| malaria | whoContextId | malaria | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| mpox / Mpox | category | respiratory | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| mpox | r0Range | [1.1, 2.5] | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| mpox | cfrBallpark | 0.001 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| mpox | beta | 0.28 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| mpox | sigma | 0.12 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| mpox | gamma | 0.08 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| mpox | ifr | 0.001 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| mpox | whoContextId | absent | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| rsv / RSV (respiratory syncytial virus) | category | respiratory | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| rsv | r0Range | [1.5, 3] | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| rsv | cfrBallpark | 0.002 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| rsv | beta | 0.4 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| rsv | sigma | 0.25 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| rsv | gamma | 0.18 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| rsv | ifr | 0.002 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| rsv | whoContextId | absent | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| smallpox / Smallpox (historical) | category | historical | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| smallpox | r0Range | [3.5, 6] | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| smallpox | cfrBallpark | 0.3 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| smallpox | beta | 0.55 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| smallpox | sigma | 0.1 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| smallpox | gamma | 0.08 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| smallpox | ifr | 0.3 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| smallpox | whoContextId | absent | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| anthrax / Anthrax (natural / zoonotic) | category | historical | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| anthrax | r0Range | [0, 0.1] | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| anthrax | cfrBallpark | 0.2 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| anthrax | beta | 0.02 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| anthrax | sigma | 0.2 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| anthrax | gamma | 0.1 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| anthrax | ifr | 0.2 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| anthrax | whoContextId | absent | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| plague / Plague (Yersinia pestis) | category | historical | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| plague | r0Range | [0.5, 3] | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| plague | cfrBallpark | 0.1 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| plague | beta | 0.3 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| plague | sigma | 0.2 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| plague | gamma | 0.15 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| plague | ifr | 0.1 | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| plague | whoContextId | absent | [src/lib/preparedness/pathogens.ts : PATHOGENS] |

Pathogen table shows R0 range and CFR. Star sets the primary sim pathogen. Toggle switches change `pathogenEnabled` only. [src/components/preparedness/PathogenTable.tsx : PathogenTable] [src/components/preparedness/PreparednessShell.tsx : PreparednessShell] PARTIAL

Initial enabled toggles: covid19, influenza_seasonal, measles. [src/components/preparedness/PreparednessShell.tsx : initialEnabled] BUILT

---

## 5. SIMULATION ENGINE

Model type: SEIR-lite. File comment: "SEIR-lite epidemic step for civilian preparedness drills." [src/lib/preparedness/world-state.ts] BUILT

Compartments and side fields on RegionState: S, E, I, R, hospitalized, deaths, incidence. [src/lib/preparedness/types.ts : RegionState] BUILT

Time step: DT_DAYS = 0.25. SEC_PER_DAY = 86400. CHECKPOINT_EVERY = 64. [src/lib/preparedness/world-state.ts] BUILT

Integrator entry: `snapshotAt(scenario, t)`. day = t / 86400. target steps = max(1, ceil(day / 0.25)) when day >= 0. At t = 0, one step runs. [src/lib/preparedness/world-state.ts : snapshotAt] [src/lib/preparedness/world-state.ts : stepsForDay] BUILT

### Update equations exactly as coded

From `effectiveBeta`: [src/lib/preparedness/world-state.ts : effectiveBeta]

```
dist = 1 - 0.55 * clamp01(policy.distancing)
school = policy.schoolClosed ? 0.85 : 1
travel = 1 - 0.4 * clamp01(policy.travelReduction)
conn = 0.7 + 0.3 * connectivity
return base * dist * school * travel * conn
```

From `stepRegion`: [src/lib/preparedness/world-state.ts : stepRegion]

```
N = max(1, S + E + I + R)
seed = seedsByDay.get(floor(day)) ?? 0
if seed > 0 and S > seed: S -= seed; E += seed
vax = clamp01(campaignRate) * S * dtDays
S -= vax; R += vax
newInf = (beta * S * I) / N * dtDays
newProg = sigma * E * dtDays
newRec = gamma * I * dtDays
newDeath = ifr * newRec
S = max(0, S - newInf)
E = max(0, E + newInf - newProg)
I = max(0, I + newProg - newRec)
R = max(0, R + newRec - newDeath)
deaths += newDeath
hospitalized = min(I * 0.12, region.population * 0.004)
incidence = newProg
```

From `hospitalStates`: [src/lib/preparedness/world-state.ts : hospitalStates]

```
share = peers.beds > 0 ? h.beds / peers.beds : 1 / max(1, peers.count)
load = demand * share
occupiedBeds = min(h.beds, load)
occupiedIcu = min(h.icuBeds, load * 0.25)
stress = h.beds > 0 ? clamp01(load / h.beds) : 0
```

From `snapshotAt` supply line: [src/lib/preparedness/world-state.ts : snapshotAt]

```
supplyUnits = max(0, supplyBase - infectious * 0.02 * max(0, day))
```

Initial region state: S = population, E = 0, I = 0, R = 0, hospitalized = 0, deaths = 0, incidence = 0. [src/lib/preparedness/world-state.ts : initRegion] BUILT

Regions step independently. No inter-region infection flow is coded. [src/lib/preparedness/world-state.ts : integrateTo] [src/lib/preparedness/world-state.ts : stepRegion] BUILT as independent regional steps. Cross-region spread during a run: NOT FOUND.

Seed application: seeds are keyed by floor(day). `stepRegion` applies the seed on every quarter-day step of that calendar day while S > seed. No once-only flag. [src/lib/preparedness/world-state.ts : prepare] [src/lib/preparedness/world-state.ts : stepRegion] BUILT

Cache: WeakMap keyed by scenario object. Policy change returns a new object via `withPolicy`. [src/lib/preparedness/world-state.ts : cacheFor] [src/lib/preparedness/world-state.ts : withPolicy] BUILT

Clock: `advance` adds wall seconds times scale to simTimeSec. [src/lib/preparedness/sim-clock.ts : advance] BUILT

### Agent layer

| Item | Finding | Evidence | Status |
| --- | --- | --- | --- |
| What one agent represents | No agent type or agent array | [src/lib/preparedness/types.ts] | NOT FOUND |
| Belief versus reality | Console reads integrator state directly. No believed-case field | [src/lib/preparedness/types.ts : WorldSnapshot] [src/components/preparedness/PreparednessShell.tsx : PreparednessShell] | NOT FOUND |
| Compliance | No compliance variable. Distancing is a direct lever | [src/lib/preparedness/types.ts : PolicyLevers] | NOT FOUND |
| Fear | No fear variable | [src/lib/preparedness/types.ts] | NOT FOUND |
| Mobility in the engine | Region connectivity scales beta. City mobilityIndex draws corridors and scales unlinked-city metrics. Corridors do not enter stepRegion | [src/lib/preparedness/world-state.ts : effectiveBeta] [src/lib/preparedness/map-features.ts : cityMobilityToGeoJson] [src/lib/preparedness/map-features.ts : computeCityMetrics] | PARTIAL |
| Supply comment | "not agents" | [src/lib/preparedness/types.ts : SupplyNode] | BUILT as a comment |

Unlinked city proxy, used when scenarioRegionId is absent and world infectious > 0: [src/lib/preparedness/map-features.ts : computeCityMetrics]

```
share = (city.population / worldPop) * city.mobilityIndex
infectious = round(worldInfectious * share * 0.35)
hospitalized = round(worldHospitalized * share * 0.35)
deaths = round(worldDeaths * share * 0.35)
incidence = infectious / max(1, city.population / 100000)
hospitalBeds fallback = round(city.population / 400)
hospitalOccupied fallback = round(hospitalized * 0.4)
```

PARTIAL

### Randomness and seeds

Epidemic integrator has no random number generator. Comment: "deterministic". [src/lib/preparedness/world-state.ts : snapshotAt] BUILT

Outbreak seeds are scenario SeedEvent records, not RNG seeds. [src/lib/preparedness/types.ts : SeedEvent] BUILT

Hospital sample generator uses mulberry32(20260822). [scripts/build-hospitals.mjs] BUILT

User-facing run seed control: NOT FOUND.

---

## 6. POLICY LEVERS

| lever | variable it changes | effect size | cost | duration or delay | file |
| --- | --- | --- | --- | --- | --- |
| distancing | effective beta | multiplier 1 - 0.55 * clamp01(distancing). UI slider 0 to 100 percent | NOT FOUND | NOT FOUND. Applied when the scenario object is prepared | [src/lib/preparedness/world-state.ts : effectiveBeta] [src/components/preparedness/PolicyPanel.tsx : PolicyPanel] |
| schoolClosed | effective beta | multiplier 0.85 when true, else 1 | NOT FOUND | NOT FOUND | [src/lib/preparedness/world-state.ts : effectiveBeta] [src/components/preparedness/PolicyPanel.tsx : PolicyPanel] |
| travelReduction | effective beta | multiplier 1 - 0.4 * clamp01(travelReduction). UI slider 0 to 100 percent | NOT FOUND | NOT FOUND | [src/lib/preparedness/world-state.ts : effectiveBeta] [src/components/preparedness/PolicyPanel.tsx : PolicyPanel] |
| campaignRate | S to R flow | vax = clamp01(campaignRate) * S * dtDays each step. UI slider 0 to 20, stored as value/1000, so 0 to 0.02 per day | Does not subtract supply stock | NOT FOUND | [src/lib/preparedness/world-state.ts : stepRegion] [src/components/preparedness/PolicyPanel.tsx : PolicyPanel] [src/lib/preparedness/world-state.ts : snapshotAt] |
| connectivity (not a user lever) | effective beta | multiplier 0.7 + 0.3 * connectivity | none | none | [src/lib/preparedness/world-state.ts : effectiveBeta] [src/lib/preparedness/scenarios.ts : REGIONS] |

Policy levers: BUILT
Lever cost: NOT FOUND
Lever delay: NOT FOUND

`onPolicyChange` calls `withPolicy` and does not seek the clock to 0. [src/components/preparedness/PreparednessShell.tsx : onPolicyChange] BUILT

---

## 7. SCORING AND RESOURCES

| Item | Finding | Evidence | Status |
| --- | --- | --- | --- |
| Objectives | Scenario descriptions mention practice. No tested objective | [src/lib/preparedness/scenarios.ts] | NOT FOUND |
| Score scale | No score field or score UI | search of src for score in preparedness modules | NOT FOUND |
| Pass mark | NOT FOUND | | NOT FOUND |
| Fail conditions | NOT FOUND | | NOT FOUND |
| Budget | NOT FOUND | [src/lib/preparedness/types.ts] | NOT FOUND |
| Display stress bands | >= 0.85 Critical surge; >= 0.6 Elevated; >= 0.35 Moderate; else Stable. These do not end the run | [src/components/preparedness/CityDetailPanel.tsx : stressLabel] | BUILT as display only |

### Starting resources

| resource | starting value | how consumed | feedback into SEIR | file | status |
| --- | --- | --- | --- | --- | --- |
| Scenario beds, nyc | 1200 | occupiedBeds = min(beds, load) | none | [src/lib/preparedness/scenarios.ts : HOSPITALS] [src/lib/preparedness/world-state.ts : hospitalStates] | BUILT |
| Scenario ICU, nyc | 180 | occupiedIcu = min(icuBeds, load * 0.25) | none | same | BUILT |
| Scenario beds, lon | 900 | same | none | same | BUILT |
| Scenario ICU, lon | 140 | same | none | same | BUILT |
| Scenario beds, par | 850 | same | none | same | BUILT |
| Scenario ICU, par | 120 | same | none | same | BUILT |
| Scenario beds, sgp | 700 | same | none | same | BUILT |
| Scenario ICU, sgp | 110 | same | none | same | BUILT |
| Scenario beds, nbo | 500 | same | none | same | BUILT |
| Scenario ICU, nbo | 60 | same | none | same | BUILT |
| Scenario beds, sao | 1100 | same | none | same | BUILT |
| Scenario ICU, sao | 150 | same | none | same | BUILT |
| Scenario beds, tyo | 1400 | same | none | same | BUILT |
| Scenario ICU, tyo | 200 | same | none | same | BUILT |
| Scenario beds, ber | 750 | same | none | same | BUILT |
| Scenario ICU, ber | 100 | same | none | same | BUILT |
| MCM stock s_eu | 2000000 | display burn only: supplyBase - infectious * 0.02 * day | none | [src/lib/preparedness/scenarios.ts : SUPPLIES] [src/lib/preparedness/world-state.ts : snapshotAt] | PARTIAL |
| MCM stock s_us | 3500000 | same | none | same | PARTIAL |
| MCM stock s_as | 1800000 | same | none | same | PARTIAL |
| MCM stock s_af | 400000 | same | none | same | PARTIAL |
| Budget | NOT FOUND | NOT FOUND | NOT FOUND | | NOT FOUND |

Hospital names are marked "(illustrative)". [src/lib/preparedness/scenarios.ts : HOSPITALS]
Supply names are marked "(illustrative)". [src/lib/preparedness/scenarios.ts : SUPPLIES]

Live status bar shows infectious, hospitalized, deaths. It does not show supplyUnits or recovered. [src/components/preparedness/ConsoleStatusBar.tsx : ConsoleStatusBar] PARTIAL

Unused component StatusBar would show MCM stock. PreparednessShell does not import StatusBar. [src/components/preparedness/StatusBar.tsx : StatusBar] [src/components/preparedness/PreparednessShell.tsx : PreparednessShell] PARTIAL

snapshotAt computes totals.recovered and totals.supplyUnits. [src/lib/preparedness/world-state.ts : snapshotAt] BUILT

Global hospital sample beds are not used by hospitalStates. [src/lib/preparedness/world-state.ts : hospitalStates] [public/data/hospitals.geojson] PARTIAL

---

## 8. SCENARIO WALKTHROUGH

Exact sequence found in the UI code:

1. User opens `/`. Landing page shows hero, four cards, and Launch console links to `/console`. [src/app/page.tsx : LandingPage] BUILT
2. `/console` and `/preparedness` both render PreparednessShell with SSR off. [src/app/console/page.tsx : ConsolePage] [src/app/preparedness/page.tsx] BUILT
3. Shell starts demoImportationWave with covid19, clock playing, scale 21600, view mode 3d, all five layers on. [src/components/preparedness/PreparednessShell.tsx : PreparednessShell] BUILT
4. Map opens at center [10, 25], zoom 1.5, minZoom 0.8, maxZoom 18. [src/components/preparedness/PreparednessMap.tsx : PreparednessMap] BUILT
5. User may star a pathogen. Clock seeks to 0. [src/components/preparedness/PreparednessShell.tsx : setActivePathogen] BUILT
6. User may open Scenarios and pick a scenario. Clock seeks to 0. Active pathogen is kept. [src/components/preparedness/PreparednessShell.tsx : handlePickScenario] BUILT
7. User may open Policy and move levers. Clock is not reset. [src/components/preparedness/PreparednessShell.tsx : onPolicyChange] BUILT
8. User may open Map, play/pause, reset, change scale, fly to a city, read WHO blurb if the pathogen has whoContextId. [src/components/preparedness/PreparednessShell.tsx : PreparednessShell] BUILT
9. User may press Run stress drill. Loads hospital surge, scale 86400, flies to city_nyc. [src/components/preparedness/PreparednessShell.tsx : runStressDrill] BUILT
10. Status bar shows LIVE, Zulu time, sim time, pathogen name, infectious, hospitalized, deaths. [src/components/preparedness/ConsoleStatusBar.tsx : ConsoleStatusBar] BUILT
11. Debrief screen: NOT FOUND
12. Run export: NOT FOUND
13. Scoring screen: NOT FOUND

Landing get-started steps: "Open Bastion in a desktop browser." "Pick a pathogen and a scenario." "Press Run stress drill and watch the system respond." [src/app/page.tsx : LandingPage] BUILT

Discrete decision turns: NOT FOUND. The clock runs until pause or reset. [src/lib/preparedness/sim-clock.ts : advance]

---

## 9. GEOSPATIAL SYSTEM

| Item | Value | Evidence | Status |
| --- | --- | --- | --- |
| Map library | maplibre-gl 5.24.0 | [package-lock.json] [src/components/preparedness/PreparednessMap.tsx : PreparednessMap] | BUILT |
| Default projection | 3d | [src/components/preparedness/PreparednessShell.tsx : PreparednessShell] | BUILT |
| Globe to mercator switch | zoom 5.5 | [src/components/preparedness/PreparednessMap.tsx : GLOBE_MAX_ZOOM] | BUILT |
| City fly-to zoom | 11.2 | [src/components/preparedness/PreparednessMap.tsx : CITY_ZOOM] | BUILT |
| Map min zoom | 0.8 | [src/components/preparedness/PreparednessMap.tsx : PreparednessMap] | BUILT |
| Map max zoom | 18 | [src/components/preparedness/PreparednessMap.tsx : PreparednessMap] | BUILT |
| Basemap maxzoom | 16 | [src/lib/preparedness/map-style.ts : PREPAREDNESS_STYLE] | BUILT |
| Building-level view | NOT FOUND as a named building inspector. City zoom 11.2 is the closest coded view | [src/components/preparedness/PreparednessMap.tsx : flyToCity] | NOT FOUND |
| Satellite imagery view | NOT FOUND in preparedness map code. globals.css still contains leftover satellite/hologram class names | [src/app/globals.css] | NOT FOUND in live console |
| Hologram view | NOT FOUND in preparedness components. CSS comment remains: "3D NORAD hologram layer" | [src/app/globals.css] | NOT FOUND in live console |
| react-globe.gl | declared, unused in src | [package.json] | PARTIAL leftover dependency |
| satellite.js | declared, unused in src | [package.json] | PARTIAL leftover dependency |
| three | declared, unused in src | [package.json] | PARTIAL leftover dependency |

### Data sources and attribution text found in the repo

| Source | Where used | Attribution or licence text in repo | Evidence |
| --- | --- | --- | --- |
| Esri World Dark Gray Canvas raster | basemap | "Esri, HERE, Garmin, © OpenStreetMap contributors" | [src/lib/preparedness/map-style.ts : PREPAREDNESS_STYLE] |
| MapLibre demotiles | country labels and glyphs | no licence text in repo beyond the URL | [src/lib/preparedness/map-style.ts : PREPAREDNESS_STYLE] |
| CARTO | not used now. Comment: CARTO raster tiles require an API key | [src/lib/preparedness/map-style.ts] | BUILT as a comment |
| Synthetic hospital sample | clustered map layer | metadata attribution: "Synthetic metro-anchored sample for Bastion preparedness UI. Aligns conceptually with Global Healthsites Mapping Project / OSM hospital amenity patterns." Description says prefer healthsites.io / OSM amenity=hospital extracts (ODbL) | [public/data/hospitals.geojson] [scripts/build-hospitals.mjs] |
| WHO / GHO teaching themes | map slideout blurb | WHO_ATTRIBUTION string | [src/lib/preparedness/who-context.ts : WHO_ATTRIBUTION] |
| submarine-cables.json | not imported by src | no attribution module found | [public/data/submarine-cables.json] | PARTIAL unused file |
| Live OpenStreetMap extract | NOT FOUND as a committed facility extract | [scripts/build-hospitals.mjs] | NOT FOUND |
| Satellite imagery tiles | NOT FOUND in preparedness style | [src/lib/preparedness/map-style.ts : PREPAREDNESS_STYLE] | NOT FOUND |

Hospital sample count: 3872. generated: 2026-08-22. File size: 1059209 bytes. [public/data/hospitals.geojson] BUILT

Replace synthetic hospitals with a healthsites.io / OSM extract: comment says prefer this "when you have bandwidth". [scripts/build-hospitals.mjs] PLANNED

Map layers: incidence, hospitals, supplies, cities, mobility. [src/components/preparedness/LayerRail.tsx : LayerId] BUILT

Live outbreak numbers are written with setFeatureState. [src/components/preparedness/PreparednessMap.tsx : applyLiveState] BUILT

Mobility dash comment says dashes are animated at runtime. Current PreparednessMap has no setPaintProperty dash update. Static line-dasharray is [0, 1.5, 2]. [src/lib/preparedness/map-style.ts : MOBILITY_LINE_PAINT] [src/components/preparedness/PreparednessMap.tsx : PreparednessMap] PARTIAL

---

## 10. AI AND INTERACTION

| Item | Finding | Evidence | Status |
| --- | --- | --- | --- |
| Natural-language "Ask the map" | NOT FOUND | search of src | NOT FOUND |
| Anthropic SDK | declared ^0.100.1, locked 0.100.1, no import in src | [package.json] [package-lock.json] | PARTIAL leftover dependency |
| Live model or API for Bastion answers | NOT FOUND | | NOT FOUND |
| WHO blurbs | static text, not a model | [src/lib/preparedness/who-context.ts : WHO_CONTEXT] | BUILT |
| Simulation PDF briefing export | NOT FOUND | | NOT FOUND |
| Marketing showcase PDF | docs/showcase/bastion-showcase.pdf exists. Export script writes JPG slides and a PDF | [docs/showcase/bastion-showcase.pdf] [marketing/export.mjs] | BUILT as marketing export, not run export |
| Marketing Chrome path | /Applications/Google Chrome.app/Contents/MacOS/Google Chrome | [marketing/chrome.mjs] | BUILT |
| Colour-blind palette | NOT FOUND | search of src | NOT FOUND |
| Reduced motion | three prefers-reduced-motion blocks in globals.css. They target .scanline, .console-gate, and .mobile-live classes. PreparednessShell does not use those class names | [src/app/globals.css] [src/components/preparedness/PreparednessShell.tsx] | PARTIAL |
| ARIA labels | present on console controls | [src/components/preparedness/ToolStrip.tsx] [src/components/preparedness/PathogenTable.tsx] [src/components/preparedness/TimeControl.tsx] | BUILT |
| Mobile layout | landing page hides launch controls with desktopOnly and tells the user to open Bastion on a desktop. Preparedness components have no mobile- class usage | [src/app/page.tsx : LandingPage] [src/components/preparedness] | PARTIAL |
| userScalable | false. maximumScale 1 | [src/app/layout.tsx : viewport] | BUILT |

---

## 11. ARCHITECTURE

No backend service, database, or API route is present. [no src/app/api directory] NOT FOUND

Numbered connections:

1. Browser -> `/` : landing page HTML. [src/app/page.tsx : LandingPage]
2. Landing page -> `/console` : navigation. [src/app/page.tsx : LandingPage]
3. `/console` -> PreparednessShell : client render, SSR off. [src/app/console/page.tsx : ConsolePage]
4. `/preparedness` -> PreparednessShell : same shell. [src/app/preparedness/page.tsx]
5. PreparednessShell -> sim-clock : wall time to simTimeSec. [src/components/preparedness/PreparednessShell.tsx : PreparednessShell] [src/lib/preparedness/sim-clock.ts : advance]
6. PreparednessShell -> snapshotAt : scenario + sim time -> WorldSnapshot. [src/lib/preparedness/world-state.ts : snapshotAt]
7. PreparednessShell -> PreparednessMap.renderSnapshot : scenario + snapshot. [src/components/preparedness/PreparednessMap.tsx : renderSnapshot]
8. PreparednessMap -> MapLibre sources : GeoJSON for regions, hospitals, supplies, cities, mobility. [src/lib/preparedness/map-features.ts]
9. PreparednessMap -> `/data/hospitals.geojson` : global hospital sample after city dots paint. [src/components/preparedness/PreparednessMap.tsx : armGlobalHospitals]
10. PreparednessMap -> Esri tile server : basemap raster. [src/lib/preparedness/map-style.ts : PREPAREDNESS_STYLE]
11. PreparednessMap -> demotiles.maplibre.org : glyphs and country centroids. [src/lib/preparedness/map-style.ts : PREPAREDNESS_STYLE]
12. PathogenTable -> PreparednessShell : pathogen id. [src/components/preparedness/PathogenTable.tsx : PathogenTable]
13. PreparednessShell -> applyPathogenToScenario : beta, sigma, gamma, ifr. [src/lib/preparedness/pathogens.ts : applyPathogenToScenario]
14. PolicyPanel -> PreparednessShell -> withPolicy : Partial<PolicyLevers>. [src/components/preparedness/PolicyPanel.tsx : PolicyPanel] [src/lib/preparedness/world-state.ts : withPolicy]
15. ScenarioPicker -> PreparednessShell : Scenario object. [src/components/preparedness/ScenarioPicker.tsx : ScenarioPicker]
16. PreparednessShell -> who-context : whoContextId -> WHO blurb. [src/lib/preparedness/who-context.ts : getWhoContext]
17. PreparednessShell -> ConsoleStatusBar : infectious, hospitalized, deaths, dayLabel. [src/components/preparedness/ConsoleStatusBar.tsx : ConsoleStatusBar]
18. City pick -> computeCityMetrics -> CityDetailPanel. [src/lib/preparedness/map-features.ts : computeCityMetrics] [src/components/preparedness/CityDetailPanel.tsx : CityDetailPanel]
19. Frontend -> backend engine: NOT FOUND. Engine runs in the browser.
20. Frontend -> storage: NOT FOUND. No saved-run store.
21. Frontend -> Anthropic: NOT FOUND in current src.

### Main data entities and fields

| Entity | Fields | Evidence |
| --- | --- | --- |
| Region | id, name, country, position.lat, position.lng, population, connectivity | [src/lib/preparedness/types.ts : Region] |
| Hospital | id, regionId, name, position, beds, icuBeds | [src/lib/preparedness/types.ts : Hospital] |
| SupplyNode | id, name, position, kind, stock | [src/lib/preparedness/types.ts : SupplyNode] |
| SeedEvent | id, regionId, day, initialExposed, label | [src/lib/preparedness/types.ts : SeedEvent] |
| PolicyLevers | distancing, schoolClosed, travelReduction, campaignRate | [src/lib/preparedness/types.ts : PolicyLevers] |
| RegionState | regionId, S, E, I, R, hospitalized, deaths, incidence | [src/lib/preparedness/types.ts : RegionState] |
| HospitalState | hospitalId, occupiedBeds, occupiedIcu, stress | [src/lib/preparedness/types.ts : HospitalState] |
| Scenario | id, name, description, t0Utc, beta, sigma, gamma, ifr, regions, hospitals, supplies, seeds, policy | [src/lib/preparedness/types.ts : Scenario] |
| WorldSnapshot | time, day, regions, hospitals, totals.infectious, totals.hospitalized, totals.deaths, totals.recovered, totals.supplyUnits, policy | [src/lib/preparedness/types.ts : WorldSnapshot] |
| PathogenProfile | id, name, category, description, r0Range, cfrBallpark, seir.beta, seir.sigma, seir.gamma, seir.ifr, eraNote, whoContextId | [src/lib/preparedness/pathogens.ts : PathogenProfile] |
| MajorCity | id, name, country, countryCode, position, population, scenarioRegionId, mobilityIndex, districts | [src/lib/preparedness/major-cities.ts : MajorCity] |
| CityDistrict | id, name, dLng, dLat, weight | [src/lib/preparedness/major-cities.ts : CityDistrict] |
| ClockState | simTimeSec, scale, playing, lastWallMs | [src/lib/preparedness/sim-clock.ts : ClockState] |
| WhoContextEntry | id, title, summary, stats, ghoIndicators, sourceUrl | [src/lib/preparedness/who-context.ts : WhoContextEntry] |

---

## 12. TECH STACK

| layer | technology | exact version | where used |
| --- | --- | --- | --- |
| Framework | next | 16.2.6 | [package.json] [package-lock.json] app router |
| UI library | react | 19.2.4 | [package-lock.json] |
| UI library | react-dom | 19.2.4 | [package-lock.json] |
| Language | typescript | 5.9.3 | [package-lock.json] [tsconfig.json] |
| Map | maplibre-gl | 5.24.0 | [package-lock.json] [src/components/preparedness/PreparednessMap.tsx] |
| CSS | tailwindcss | 4.3.0 | [package-lock.json] [src/app/globals.css] |
| CSS pipeline | @tailwindcss/postcss | 4.3.0 | [package-lock.json] [postcss.config.mjs] |
| Lint | eslint | 9.39.4 | [package-lock.json] |
| Lint config | eslint-config-next | 16.2.6 | [package.json] |
| Declared unused | @anthropic-ai/sdk | 0.100.1 | [package-lock.json] no src import |
| Declared unused | react-globe.gl | 2.38.0 | [package-lock.json] no src import |
| Declared unused | satellite.js | 6.0.2 | [package-lock.json] no src import |
| Declared unused | three | 0.184.0 | [package-lock.json] no src import |
| Types | @types/node | 20.19.41 | [package-lock.json] |
| Types | @types/react | 19.2.15 | [package-lock.json] |
| Types | @types/react-dom | 19.2.3 | [package-lock.json] |
| Types | @types/three | 0.184.1 | [package-lock.json] |
| Node engines | node | >=20.0.0 | [package.json] |
| nvm | node | 22 | [.nvmrc] |
| Hosting config | vercel | framework nextjs, buildCommand npm run build | [vercel.json] |
| Fonts | Geist, Geist_Mono | next/font/google | [src/app/layout.tsx] |
| Fonts on leftover site | Instrument_Serif, Source_Sans_3 | next/font/google | [src/app/(site)/layout.tsx] |

Build script: `next build --webpack`. [package.json]
No test script. [package.json]
Lockfile version: 3. [package-lock.json]

---

## 13. METRICS

cloc: NOT FOUND on this machine. Counts below come from a Python line count of `git ls-tree origin/main`.

| language / extension | files | lines |
| --- | --- | --- |
| .tsx | 34 | 3370 |
| .ts | 12 | 2141 |
| .css | 3 | 5309 |
| .mjs | 8 | 637 |
| .md | 11 | 964 |
| .json | 7 | 7654 |
| .html | 2 | 256 |
| .svg | 9 | 28 |
| .sh | 1 | 43 |
| .geojson | 1 | 1 |
| .jpg | 11 | binary, lines not counted |
| .png | 6 | binary, lines not counted |
| .pdf | 1 | binary, lines not counted |
| (none) | 2 | 46 |

Total tracked files on origin/main: 108.
src files: 49. src lines: 10806.
Components (.tsx under src/components): 24.
Preparedness components: 13.
AAPEI components: 9.
Brand components: 2.
App page.tsx files: 8.
API routes: 0.
Tests: 0.
Test coverage: NOT FOUND.
CI workflows: NOT FOUND. No .github directory on origin/main.

Preparedness library files: 9. [src/lib/preparedness]

Data file sizes:
- public/data/hospitals.geojson: 1059209 bytes, 3872 features
- public/data/submarine-cables.json: 665094 bytes, 717 features
- public/data/who-gho-seed.json: 982 bytes

---

## 14. DEVELOPMENT TIMELINE

Command used: `git log origin/main --since=2026-04-01 --date=short --pretty=format:"%ad %s"`.
Commits on origin/main: 19. [git]
Author of all 19 commits: Jon Gurakuqi. [git shortlog]
April 2026 commits: 0. [git]
Earliest commit: 032d49c, 2026-06-02, "Add supply chain chokepoint console with AIS corridor views." [git]
Latest commit: e1b5f83, 2026-11-01, "Document Bastion with the showcase pictures and the battlement mark." [git]

| month | number of commits | main features added |
| --- | --- | --- |
| Apr 2026 | 0 | NOT FOUND in this repository history |
| May 2026 | 0 | NOT FOUND in this repository history |
| Jun 2026 | 4 | Stellar supply-chain / AIS console, GitHub push script, remote rename, satellite catalog work. Current tree no longer contains that app code. [git] |
| Jul 2026 | 3 | Stellar console gate, live AIS stack, Axiom AIS dots, vessel paint typing fix. [git] |
| Aug 2026 | 9 | Pivot to ICBM wargame; hosting split docs; replace ICBM with preparedness simulator; Bastion rebrand; pathogen, hospital, WHO, and map layers. [git] |
| Sep 2026 | 0 | no commits |
| Oct 2026 | 2 | City focus drills and incremental sim; landing page, brand kit, showcase export. [git] |
| Nov 2026 | 1 | Showcase pictures and battlement mark documentation; outbreak dots update in place. [git] |
| Dec 2026 | 0 | no commits on origin/main |

### Ten milestones

The repository has 19 commits. The ten below are the product-shaping commits, not a claim that the other nine are unimportant.

| date | hash | milestone | evidence |
| --- | --- | --- | --- |
| 2026-06-02 | 032d49c | First commit in this repository: supply chain chokepoint console with AIS corridor views | [git] |
| 2026-07-16 | f375c0a | Stellar console gate and live AIS stack | [git] |
| 2026-08-16 | 077afde | main pivoted to Strategic Forces ICBM simulator; maritime frozen on a branch | [git] |
| 2026-08-18 | 11275c4 | Origin/Vercel separation between maritime and ICBM documented | [git] |
| 2026-08-22 | 7b92b71 | ICBM wargame replaced by civilian pandemic preparedness simulator | [git] |
| 2026-08-22 | 166cfc8 | Maritime console chrome mirrored for preparedness Environment B | [git] |
| 2026-08-22 | 522c622 | Environment B rebranded as Bastion; WHO, pathogen, hospital, and map layers added | [git] |
| 2026-10-05 | 862b060 | City focus drills; incremental snapshotAt cache | [git] |
| 2026-10-31 | 202b475 | Landing page, brand kit, LinkedIn showcase export; console moved to /console | [git] |
| 2026-11-01 | e1b5f83 | Showcase pictures and battlement mark documented; outbreak updates in place | [git] |

Bastion-era commits on main: 6, from 7b92b71 through e1b5f83. [git]

---

## 15. STATUS

Canonical counts for this dossier are the rows in the three tables below.

### BUILT

| item | evidence |
| --- | --- |
| Landing page at / | [src/app/page.tsx : LandingPage] |
| Console at /console | [src/app/console/page.tsx : ConsolePage] |
| Console at /preparedness | [src/app/preparedness/page.tsx] |
| SEIR-lite integrator | [src/lib/preparedness/world-state.ts : snapshotAt] |
| Deterministic quarter-day steps | [src/lib/preparedness/world-state.ts : DT_DAYS] |
| Incremental integrator cache and checkpoints | [src/lib/preparedness/world-state.ts : cacheFor] |
| Sim clock | [src/lib/preparedness/sim-clock.ts : advance] |
| Four scenarios | [src/lib/preparedness/scenarios.ts] |
| Eight SEIR regions | [src/lib/preparedness/scenarios.ts : REGIONS] |
| Eight scenario hospitals | [src/lib/preparedness/scenarios.ts : HOSPITALS] |
| Four supply nodes | [src/lib/preparedness/scenarios.ts : SUPPLIES] |
| Twenty pathogen profiles | [src/lib/preparedness/pathogens.ts : PATHOGENS] |
| Sixteen major cities | [src/lib/preparedness/major-cities.ts : MAJOR_CITIES] |
| Four policy levers | [src/components/preparedness/PolicyPanel.tsx : PolicyPanel] |
| Hospital bed and ICU stress math | [src/lib/preparedness/world-state.ts : hospitalStates] |
| MapLibre 2D/3D console map | [src/components/preparedness/PreparednessMap.tsx : PreparednessMap] |
| Incidence, hospital, supply, city, mobility layers | [src/components/preparedness/LayerRail.tsx : LayerRail] |
| Global hospital sample of 3872 points | [public/data/hospitals.geojson] |
| City fly-to and district corridors | [src/components/preparedness/PreparednessMap.tsx : flyToCity] |
| City detail panel | [src/components/preparedness/CityDetailPanel.tsx : CityDetailPanel] |
| Stress drill | [src/components/preparedness/PreparednessShell.tsx : runStressDrill] |
| WHO static context blurbs | [src/lib/preparedness/who-context.ts : WHO_CONTEXT] |
| Live status totals for infectious, hospitalized, deaths | [src/components/preparedness/ConsoleStatusBar.tsx : ConsoleStatusBar] |
| Feature-state map updates | [src/components/preparedness/PreparednessMap.tsx : applyLiveState] |
| ARIA labels on console controls | [src/components/preparedness/ToolStrip.tsx : ToolStrip] |
| Marketing showcase images and PDF | [docs/showcase] [marketing/export.mjs] |
| Brand mark | [src/components/BastionMark.tsx : BastionMark] |

BUILT row count: 27

### PARTIAL

| item | evidence |
| --- | --- |
| MCM stock computed but not shown on live status bar | [src/lib/preparedness/world-state.ts : snapshotAt] [src/components/preparedness/ConsoleStatusBar.tsx : ConsoleStatusBar] |
| Unused StatusBar component | [src/components/preparedness/StatusBar.tsx : StatusBar] |
| Campaign does not consume stock | [src/lib/preparedness/world-state.ts : stepRegion] |
| Stock does not feed back into SEIR | [src/lib/preparedness/world-state.ts : snapshotAt] |
| Eight cities have no SEIR region and use a proxy | [src/lib/preparedness/map-features.ts : computeCityMetrics] |
| Pathogen toggles do not change the sim | [src/components/preparedness/PreparednessShell.tsx : pathogenEnabled] |
| Sandbox text promises seed presets that the picker does not provide | [src/lib/preparedness/scenarios.ts : blankPreparedness] [src/components/preparedness/ScenarioPicker.tsx : ScenarioPicker] |
| Global hospital points are decorative for surge math | [src/lib/preparedness/world-state.ts : hospitalStates] |
| Mobility is drawn, not simulated as agents | [src/lib/preparedness/map-features.ts : cityMobilityToGeoJson] |
| Mobility dash animation comment without runtime dash updates | [src/lib/preparedness/map-style.ts : MOBILITY_LINE_PAINT] |
| Reduced-motion CSS exists for leftover classes, not for the preparedness shell | [src/app/globals.css] |
| Console is desktop-oriented | [src/app/page.tsx : LandingPage] |
| Leftover AAPEI site routes | [src/app/(site)/layout.tsx] |
| Unused declared packages anthropic, react-globe.gl, satellite.js, three | [package.json] |
| Unused submarine-cables.json | [public/data/submarine-cables.json] |
| who-gho-seed.json unused and not strict JSON | [public/data/who-gho-seed.json] |
| Leftover AIS scripts | [scripts/check-ais-health.mjs] |
| Stale Stellar PROJECT.md and DEVELOPMENT_HISTORY.md | [PROJECT.md] [docs/DEVELOPMENT_HISTORY.md] |
| t0Utc written and unused | [src/lib/preparedness/scenarios.ts : baseScenario] |
| findNearestCity exported and unused in src | [src/lib/preparedness/major-cities.ts : findNearestCity] |

PARTIAL row count: 20

### PLANNED

| item | evidence |
| --- | --- |
| Replace synthetic hospital sample with a healthsites.io / OSM amenity=hospital extract when bandwidth allows | [scripts/build-hospitals.mjs] |

PLANNED row count: 1

No other future feature is labelled as planned in README or SCOPE. Scoring, debrief, export, agents, budget, and tests are NOT FOUND, not PLANNED.

---

## 16. KNOWN ISSUES

Search of origin/main for TODO, FIXME, and HACK: no matches. [git grep / ripgrep on origin/main]

| area | marker | file |
| --- | --- | --- |
| all areas | none | NOT FOUND |

Unmarked issues observed while reading code, listed as facts rather than TODO markers:

| area | issue | evidence |
| --- | --- | --- |
| engine | Seed can apply on every quarter-day step of the seed day | [src/lib/preparedness/world-state.ts : stepRegion] |
| engine | Policy change rebuilds history from day 0 under the new policy | [src/lib/preparedness/world-state.ts : withPolicy] [src/components/preparedness/PreparednessShell.tsx : onPolicyChange] |
| engine | Regions do not exchange infection | [src/lib/preparedness/world-state.ts : integrateTo] |
| resources | MCM burn is display-only | [src/lib/preparedness/world-state.ts : snapshotAt] |
| UI | Live bar omits MCM stock | [src/components/preparedness/ConsoleStatusBar.tsx : ConsoleStatusBar] |
| docs | PROJECT.md still describes Stellar | [PROJECT.md] |
| leftover | AAPEI routes still compile | [src/app/(site)] |

---

## 17. PERFORMANCE

Measured frame rate, load time, and simulation wall-clock benchmarks: NOT FOUND. No benchmark output is committed.

Coded performance-related values that do exist:

| item | value | evidence |
| --- | --- | --- |
| HUD refresh interval | 250 ms | [src/components/preparedness/PreparednessShell.tsx : HUD_INTERVAL_MS] |
| Map push throttle while playing | 90 ms | [src/components/preparedness/PreparednessShell.tsx : PreparednessShell] |
| Paused console frame loop | stopped | [src/components/preparedness/PreparednessShell.tsx : PreparednessShell] |
| Integrator step | 0.25 day | [src/lib/preparedness/world-state.ts : DT_DAYS] |
| Checkpoint interval | 64 steps | [src/lib/preparedness/world-state.ts : CHECKPOINT_EVERY] |
| Map worker count | 2 | [src/components/preparedness/PreparednessMap.tsx : PreparednessMap] |
| Hospital clusterMaxZoom | 9 | [src/components/preparedness/PreparednessMap.tsx : PreparednessMap] |
| Hospital clusterRadius | 48 | [src/components/preparedness/PreparednessMap.tsx : PreparednessMap] |
| Hospital sample size | 3872 points | [public/data/hospitals.geojson] |
| Hospital sample bytes | 1059209 | filesystem size of public/data/hospitals.geojson |
| Debug hook | /console?debug exposes window.__map | [src/components/preparedness/PreparednessMap.tsx : PreparednessMap] |
| README claim | outbreak dots update in place | [README.md] |

---

## 18. PARAMETER SOURCES

| parameter | value | cited source in code or comments | classification |
| --- | --- | --- | --- |
| pathogen r0Range | per catalog | "public literature" / "Approximate basic reproduction number range (public literature)" | estimate. No paper title, author, or DOI |
| pathogen cfrBallpark | per catalog | "public literature / historical" | estimate. No paper title |
| pathogen beta, sigma, gamma, ifr | per catalog | "SEIR-ish educational defaults" | placeholder / educational default |
| scenario default beta, sigma, gamma, ifr | 0.45, 0.2, 0.12, 0.004 | "Illustrative SEIR defaults (educational)." | placeholder |
| distancing coefficient | 0.55 | none | estimate or placeholder |
| school multiplier | 0.85 | none | estimate or placeholder |
| travel coefficient | 0.4 | none | estimate or placeholder |
| connectivity mix | 0.7 + 0.3 * connectivity | none | estimate or placeholder |
| hospitalization fraction | 0.12 | "illustrative surge visibility" | placeholder |
| hospitalization cap | 0.004 of population | same comment | placeholder |
| ICU share | 0.25 | none | estimate or placeholder |
| supply burn | 0.02 | "Burn rate rises with infectious burden (logistics stress)." | placeholder |
| region populations | see REGIONS | none | placeholder |
| region connectivity | see REGIONS | "Relative connectivity 0-1 (travel / trade intensity)." | placeholder |
| hospital beds and ICU | see HOSPITALS | names marked illustrative | placeholder |
| supply stocks | see SUPPLIES | names marked illustrative | placeholder |
| city populations | see MAJOR_CITIES | "public approximate centroids" | estimate |
| unlinked city factor | 0.35 | "educational proxy" | placeholder |
| fallback beds | population / 400 | none | placeholder |
| WHO HUD stats | teaching snapshots | WHO / GHO public materials; sourceUrl per entry | cited as WHO/GHO themes, values marked approximate |
| hospital sample | synthetic | healthsites.io / OSM named as preferred later source, not as the current source | placeholder |
| basemap | Esri Dark Gray | attribution string only | third-party tiles |

No CDC citation: NOT FOUND.
No paper DOI: NOT FOUND.
README: disease numbers are ballpark figures from the public literature, for teaching. [README.md]

---

## 19. SCREENSHOTS TO TAKE

These screens exist in the running UI. Scoring, debrief, and run-export screens do not exist.

| # | screen | route or steps |
| --- | --- | --- |
| 1 | Landing page | Open `/` |
| 2 | Globe view, default importation wave | Open `/console`. Default 3D globe, covid19, import_wave, scale Fast |
| 3 | City view with mobility corridors | `/console`, open Map slideout, click New York in Focus city, or click the city dot |
| 4 | Hospital stress list | `/console`, open Hospitals on the right tool strip |
| 5 | Policy / decision panel | `/console`, open Policy on the right tool strip |
| 6 | Pathogen catalog | `/console`, left rail Pathogens panel |
| 7 | Stress drill, New York surge | `/console`, open Map, press Run stress drill |
| 8 | Region inspection | `/console`, open Regions, or click a region heat dot |

Building view: NOT FOUND, so no screenshot step.
Scoring screen: NOT FOUND.
Debrief: NOT FOUND.
Run export: NOT FOUND.

Existing committed pictures, not new screenshots: docs/showcase/bastion-01.jpg through bastion-05.jpg, marketing/shots/global.jpg, city.jpg, hospitals.jpg, policy.jpg, public/showcase/hero.jpg. [README.md]

---

## 20. OPEN QUESTIONS

These cannot be answered from the repository alone.

1. The brief says work started in April 2026. Git history in this repository starts on 2 June 2026. Was April work done outside this git history?
2. Are the pathogen beta/sigma/gamma/ifr numbers taken from specific papers, or chosen as teaching defaults?
3. Should a policy change apply only from the current day forward? Current code recomputes from day 0.
4. Should a seed event fire once per day, or on every quarter-day step of that day?
5. Should regions infect each other during a run? README says spread is across connected regions. Code steps regions independently.
6. Should MCM stock be spent by the campaign, and should stock-out change outcomes?
7. Are scoring, budget, debrief, and export intended later, or out of scope? The repo does not mark them PLANNED.
8. Should the eight unlinked cities become SEIR regions?
9. Is the leftover AAPEI site meant to stay in this repository?
10. Is stellar-strategic-forces.vercel.app still the live host?
11. Should unused packages and AIS scripts be removed?
12. Who are the intended users, in the author's words? The code does not name roles.

---

## COUNT BLOCK

Canonical status counts from section 15:

- BUILT: 27
- PARTIAL: 20
- PLANNED: 1
