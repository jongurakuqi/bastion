// Renders the showcase slides (JPG per slide + PDF carousel) and the brand kit.
// Usage: node marketing/export.mjs [outDir]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { openPage } from "./chrome.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.resolve(process.argv[2] ?? path.join(here, "out"));
const brandOut = path.join(out, "brand");
fs.mkdirSync(brandOut, { recursive: true });

// Slides: 1080×1350 (LinkedIn portrait), exported at 2×.
const W = 1080;
const H = 1350;
const slides = await openPage(path.join(here, "showcase.html"), { width: W, height: H });
const count = await slides.evaluate("document.querySelectorAll('.slide').length");
for (let i = 0; i < count; i++) {
  await slides.shot(path.join(out, `bastion-0${i + 1}.jpg`), { x: 0, y: i * H, width: W, height: H });
}
await slides.pdf(path.join(out, "bastion-showcase.pdf"));
await slides.close();

// Brand assets: every [data-export] element in brand.html becomes a file.
for (const transparent of [false, true]) {
  const page = await openPage(path.join(here, "brand.html"), { width: 2600, height: 3600, scale: 1, transparent });
  const items = await page.evaluate(`[...document.querySelectorAll('[data-export]')]
    .filter(el => (el.dataset.transparent === 'true') === ${transparent})
    .map(el => { const r = el.getBoundingClientRect(); return { name: el.dataset.export, x: r.x, y: r.y + scrollY, width: r.width, height: r.height }; })`);
  for (const it of items) {
    const ext = path.extname(it.name).slice(1);
    const dest = it.name.startsWith("public/") ? path.join(here, "..", it.name) : path.join(brandOut, it.name);
    await page.shot(dest, { x: it.x, y: it.y, width: it.width, height: it.height }, ext === "jpg" ? "jpeg" : "png");
  }
  await page.close();
}

for (const svg of ["bastion-mark.svg"]) {
  fs.copyFileSync(path.join(here, "..", "public", svg), path.join(brandOut, svg));
}
fs.copyFileSync(path.join(here, "bastion-lockup.svg"), path.join(brandOut, "bastion-lockup.svg"));
