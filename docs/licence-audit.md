# Licence audit

Checked 2027-01-01. Each licence below was read from the licence file or the publisher's licence page. A GitHub licence label alone was not treated as enough.

This is a commercial product. Open source code may be used only when its licence allows that use. Open data follows its own licence. Vantor Open Data is CC BY-NC 4.0 and must not be served to paying users, shown in a paid product, used to train anything that ships, or used in marketing.

No code from these repositories was copied into this product in Phase 0.

## Components named in the prompt

| Component | Kind | Licence (read the file, do not guess) | Verdict |
| --- | --- | --- | --- |
| ESA SNAP / Sentinel-1 Toolbox | code | GNU GPL v3. Read in [s1tbx LICENSE.html](https://github.com/senbox-org/s1tbx/blob/master/LICENSE.html), [snap-engine LICENSE.txt](https://github.com/senbox-org/snap-engine/blob/master/LICENSE.txt), [snap-desktop LICENSE.txt](https://github.com/senbox-org/snap-desktop/blob/master/LICENSE.txt), and [snap-installer LICENSE.txt](https://github.com/senbox-org/snap-installer/blob/master/LICENSE.txt). Each file is the GNU General Public License, Version 3, 29 June 2007. | ok with conditions. Do not link, copy, or modify SNAP inside this app. A later phase may run the official program as a separate process on our servers only. Confirm that reading with a lawyer before the first paid customer. |
| ICEYE microwave-toolbox | code | GNU GPL v3. Read in [senbox-org/microwave-toolbox LICENSE.html](https://github.com/senbox-org/microwave-toolbox/blob/master/LICENSE.html) and [iceye-ltd/microwave-toolbox LICENSE.html](https://github.com/iceye-ltd/microwave-toolbox/blob/master/LICENSE.html). The ICEYE repository is an archived fork. | blocked from the app bundle. Do not bundle. Reference only. |
| Maxar Geospatial Platform Python SDK (`Maxar-Corp/maxar-geospatial-platform`) | code | MIT. Read in [LICENSE](https://github.com/Maxar-Corp/maxar-geospatial-platform/blob/main/LICENSE). Copyright 2023 Maxar Corporation. | ok with conditions. The SDK licence does not grant imagery rights. Do not install it until a later phase needs it, and keep the MIT notice if it is installed. |
| Maxar Geospatial Platform Java SDK (`Maxar-Corp/maxar-geospatial-platform-java`) | code | No licence file in the repository. `pom.xml` names "MIT License" and links to the MIT page, but the repository root contains only `README.md`, `pom.xml`, and `src`. | blocked. No licence file means all rights reserved. Do not copy, install, or link this repository. |
| Maxar portal Java SDK (`Maxar-Corp/maxar-portal-java`) | code | MIT. Read in [LICENSE](https://github.com/Maxar-Corp/maxar-portal-java/blob/main/LICENSE). Copyright 2023 Maxar Corporation. | ok with conditions. Same limit as the Python SDK: code licence only, not imagery rights. Not installed in this phase. |
| Sentinel-1 data (Copernicus) | data | Free, full and open. Read in the [Sentinel Data Legal Notice](https://sentinels.copernicus.eu/documents/247904/690755/Sentinel_Data_Legal_Notice). Use may include reproduction, distribution, communication to the public, and adaptation, including commercial use, where lawful. Modified data must carry "Contains modified Copernicus Sentinel data [Year]". | ok with conditions. Attribution required: "Contains modified Copernicus Sentinel data". |
| Capella open data | data | CC BY 4.0. Read on the [Capella support page](https://support.capellaspace.com/what-is-the-licensing-for-capellas-open-data) and the [AWS registry](https://registry.opendata.aws/capella_opendata/). Commercial use is allowed with attribution. Redistribution must also follow U.S. sanctions and export rules. | ok with conditions. Dev and demos with credit. Check the specific dataset before paid use. |
| ICEYE open data | data | CC BY 4.0. Read in the [ICEYE open data documentation](https://sar.iceye.com/6.0.8/opendata/opendata/) and the [AWS registry](https://registry.opendata.aws/iceye-opendata/). Commercial use is allowed with attribution to ICEYE. The catalogue notes that some example products may be experimental. | ok with conditions. Dev and demos with credit. Check the specific dataset before paid use. |
| Umbra open data | data | CC BY 4.0 on the [AWS registry](https://registry.opendata.aws/umbra-open-data/). The [Umbra open data page](https://umbra.space/open-data/) says the data use a Creative Commons licence and does not name the version on that page. | ok with conditions. Dev and demos with credit. Check the specific dataset licence file before paid use. |
| Vantor Open Data Program | data | CC BY-NC 4.0. Read in [s3://vantor-opendata LICENSE.TXT](https://vantor-opendata.s3.amazonaws.com/LICENSE.TXT). The grant is for NonCommercial purposes only. | blocked in production. Dev only. |
| Vantor commercial imagery and API | data and service | By contract. No commercial licence or partner agreement is on file. | blocked. Not available until a contract exists. |

## Other Maxar-Corp repositories

Each repository was opened on 2027-01-01. A repository with no licence file is blocked.

| Repository | Licence file read | Verdict |
| --- | --- | --- |
| maxarcat | MIT, LICENSE, copyright 2020 Maxar Technologies | ok with conditions |
| omar | GNU LGPL v2.1, LICENSE.txt | ok with conditions. Do not bundle into the app. Not used. |
| maxar-geospatial-platform | MIT, LICENSE | ok with conditions |
| geowave-demos | Apache-2.0, LICENSE | ok with conditions |
| ossim-geotools | MIT, LICENSE | ok with conditions |
| terraform-google-static-assets | Apache-2.0, LICENSE.txt | ok with conditions |
| slurmrestd | no licence file | blocked |
| openmaps-auth | Apache-2.0, LICENSE, copyright 2022 Maxar Technologies | ok with conditions |
| c2s-packer | MPL-2.0, LICENSE | ok with conditions |
| maxar-geospatial-platform-java | no licence file | blocked |
| maxar-portal | no licence file. setup.py says MIT, which is not a licence file. | blocked |
| OSSRH-88172 | MIT, LICENSE | ok with conditions |
| cogeotiff-core-ts | MIT, LICENSE | ok with conditions |
| geowave-geotrellis | no licence file | blocked |
| terraform-google-influx | Apache-2.0, LICENSE | ok with conditions |
| docs | no licence file | blocked |
| oc2s-metrics-dashboards | no licence file | blocked |
| mn-data-info | no licence file | blocked |
| fortify-ssc | no licence file | blocked |
| imf-feature-parse | no licence file | blocked |
| versionUpdaterPlugin | no licence file | blocked |
| kubergrunt | Apache-2.0, LICENSE | ok with conditions |
| extrct-proc-feats | no licence file | blocked |
| maxar-portal-java | MIT, LICENSE | ok with conditions |
| sh-jhub-image | no licence file | blocked |
| maxar-geospatial-platform-r | MIT, LICENSE.md. LICENSE is the short MIT header. | ok with conditions |
| ossim-batch-test | no licence file | blocked |
| terraform-google-load-balancer | Apache-2.0, LICENSE.txt | ok with conditions |
| transform-api-ts | MIT, LICENSE | ok with conditions |
| terraform-google-sql | Apache-2.0, LICENSE.txt | ok with conditions |
| terraform | MPL-2.0, LICENSE | ok with conditions |
| terraform-google-network | Apache-2.0, LICENSE | ok with conditions |
| transform-ol-ts | MIT, LICENSE | ok with conditions |
| terraform-google-gke | Apache-2.0, LICENSE | ok with conditions |
| ossim-msp-plugin | MIT, LICENSE | ok with conditions |
| ModalAI_ProtoLogging | no licence file | blocked |
| omar-merge-to-master | no licence file | blocked |
| UMS-flowable-spring-boot | no licence file | blocked |
| terraform-kubernetes-helm | Apache-2.0, LICENSE | ok with conditions |

No Vantor-branded SDK repository was found. Community clients such as `michael-cw/vantorr` and `opengeos/maplibre-gl-vantor` are not official SDKs and are not used.

## Sources already in this product

| Component | Kind | Licence read | Verdict |
| --- | --- | --- | --- |
| Natural Earth coastline | data | [Terms of use](https://www.naturalearthdata.com/about/terms-of-use/): public domain, commercial use allowed, credit unnecessary. | ok for commercial. Credit shown anyway: "Made with Natural Earth." |
| OpenStreetMap | data | [Copyright page](https://www.openstreetmap.org/copyright): ODbL. Credit OpenStreetMap and state that the data are under the Open Database License. | ok with conditions |
| OpenMapTiles schema | data design | [LICENSE.md](https://github.com/openmaptiles/openmaptiles/blob/master/LICENSE.md): design CC BY 4.0. Credit OpenMapTiles. | ok with conditions |
| OpenFreeMap tiles | service | [openfreemap.org](https://openfreemap.org/): commercial use allowed, attribution required, project code MIT. | ok with conditions |
| sharp libvips binaries already installed by Next | code | Installed package licence field: LGPL-3.0-or-later. | ok with conditions. LGPL is outside the GPL/AGPL ban in the CI check. Not added by this phase. |
| `@mapbox/jsonlint-lines-primitives` 2.0.2, pulled in by MapLibre | code | The installed package has no licence field and no LICENSE file. The upstream [LICENSE](https://github.com/mapbox/jsonlint/blob/release-mapbox-scoped/LICENSE) was read and is MIT, copyright 2012 Zachary Carter. | ok with conditions. The MIT notice is recorded in `tools/licence-reads.json`. If the installed version changes, the licence is read again. |

## Gate

`tools/check-licences.ts` fails when a production dependency, or a package it depends on, is GPL or AGPL, or when a file under `src/` imports a path listed in `tools/licence-blocks.json`.

Credits are in `NOTICE` and on `/sources`.
