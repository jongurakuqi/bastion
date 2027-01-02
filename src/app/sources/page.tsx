import type { Metadata } from "next";
import { readFileSync } from "node:fs";
import path from "node:path";
import Link from "next/link";

import {
  ATTRIBUTION_CAPELLA,
  ATTRIBUTION_COASTLINE,
  ATTRIBUTION_GIBS,
  ATTRIBUTION_ICEYE,
  ATTRIBUTION_OPENFREEMAP,
  ATTRIBUTION_OPENMAPTILES,
  ATTRIBUTION_OSM,
  ATTRIBUTION_SENTINEL,
  ATTRIBUTION_UMBRA,
  PRODUCT_WORDMARK,
} from "@/copy/brand";

import s from "./sources.module.css";

export const metadata: Metadata = {
  title: "Sources",
  description: "Credits and licence notes for the data this product can show.",
};

const credits = [
  ATTRIBUTION_SENTINEL,
  ATTRIBUTION_COASTLINE,
  ATTRIBUTION_OSM,
  ATTRIBUTION_OPENMAPTILES,
  ATTRIBUTION_OPENFREEMAP,
  ATTRIBUTION_GIBS,
  ATTRIBUTION_CAPELLA,
  ATTRIBUTION_ICEYE,
  ATTRIBUTION_UMBRA,
];

export default function SourcesPage() {
  const notice = readFileSync(path.join(process.cwd(), "NOTICE"), "utf8");
  return (
    <main className={s.page}>
      <p className={s.mark}>
        <Link href="/">{PRODUCT_WORDMARK}</Link>
      </p>
      <p className={s.kicker}>Data sources and limits</p>
      <h1>What Hyperion shows, and what it cannot</h1>
      <table className={s.table}>
        <thead>
          <tr>
            <th>Source</th>
            <th>Used for</th>
            <th>Age</th>
            <th>Limits</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>AIS ship broadcasts</td>
            <td>Positions, names, destinations</td>
            <td>Seconds to minutes</td>
            <td>
              Only ships that broadcast. Shore receivers only, so open ocean has gaps. This build has no AIS key, and no
              position is invented.
            </td>
          </tr>
          <tr>
            <td>Sentinel-1 radar (Copernicus)</td>
            <td>Finding ships, including silent ones</td>
            <td>Hours to days</td>
            <td>
              About 10 m detail. Finds large ships, misses small boats. Not live. Shown from zoom 9 as a cleaned picture.
              Raw speckle stays in the developer view.
            </td>
          </tr>
          <tr>
            <td>Sentinel-2 optical (Copernicus)</td>
            <td>Requested optical image</td>
            <td>Days</td>
            <td>About 10 m. Shown only after a request.</td>
          </tr>
          <tr>
            <td>Licensed radar, optional</td>
            <td>Ship detail at 0.5 m</td>
            <td>Hours</td>
            <td>Paid source. Shown only where a scene was bought. Unavailable until a written contract exists.</td>
          </tr>
          <tr>
            <td>Coastlines (OpenStreetMap)</td>
            <td>Land, ports, quays</td>
            <td>Weekly</td>
            <td>Contains data from OpenStreetMap contributors.</td>
          </tr>
        </tbody>
      </table>
      <p className={s.readFirst}>
        Read this first. Radar is never live. A coral box means “no AIS match”, not wrongdoing. A missing ship is a gap,
        not a finding. Detections are derived, not ground truth. Numbers always say how they were made.
      </p>
      <p>Contains modified Copernicus Sentinel data.</p>
      <ul>
        {credits.map((credit) => (
          <li key={credit}>{credit}</li>
        ))}
      </ul>
      <p>
        Vantor Open Data is CC BY-NC 4.0. It stays closed in a production build. Commercial Vantor imagery is unavailable
        until a written contract exists.
      </p>
      <h2>Notice</h2>
      <pre className={s.notice}>{notice}</pre>
    </main>
  );
}
