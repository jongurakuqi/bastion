import type { Metadata } from "next";
import { readFileSync } from "node:fs";
import path from "node:path";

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
  PRODUCT_NAME,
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
      <p className={s.mark}>{PRODUCT_NAME}</p>
      <h1>Sources</h1>
      <p>
        These credits apply when the named source is shown. A credit is not permission to use a
        blocked source.
      </p>
      <ul>
        {credits.map((credit) => (
          <li key={credit}>{credit}</li>
        ))}
      </ul>
      <p>
        Vantor Open Data is CC BY-NC 4.0. It stays closed in a production build. Commercial Vantor
        imagery is unavailable until a written contract exists.
      </p>
      <h2>Notice</h2>
      <pre className={s.notice}>{notice}</pre>
    </main>
  );
}
