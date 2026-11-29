/**
 * DOM layer for the hologram city: floating percentage labels above districts and key
 * buildings, and small circular person icons on tracked clusters. It owns no simulation state;
 * the layer hands it labels about once a second and a projector on every frame.
 */

import { PALETTES, type PaletteId } from "@/lib/ui/prefs";

export type LabelDesc = {
  id: string;
  /** Building kind (see `KIND`), or -1 for a district. */
  kind: number;
  title: string;
  lines: string[];
  /** Position in the layer's local metric frame. */
  x: number;
  y: number;
  z: number;
  priority: number;
};

export type TrackedDesc = { id: string; x: number; y: number; z: number; state: number };

export type Projector = (x: number, y: number, z: number) => { x: number; y: number; depth: number } | null;

const MAX_LABELS = 14;
const KIND_CLASS = ["", "hl-hospital", "hl-school", "hl-station", "hl-airport", ""];

type El = { root: HTMLDivElement; title: HTMLDivElement; body: HTMLDivElement; sig: string; w: number; h: number };

export class HologramOverlay {
  private root: HTMLDivElement;
  private labels: LabelDesc[] = [];
  private tracked: TrackedDesc[] = [];
  private els = new Map<string, El>();
  private people = new Map<string, HTMLDivElement>();
  private sel: HTMLDivElement;
  private shown = false;
  private colors = PALETTES.standard;
  private paletteId: PaletteId = "standard";

  constructor(container: HTMLElement) {
    this.root = document.createElement("div");
    this.root.className = "hl-root";
    this.root.setAttribute("aria-hidden", "true");
    this.root.style.display = "none";
    this.sel = document.createElement("div");
    this.sel.className = "hl-sel";
    this.sel.style.display = "none";
    this.root.appendChild(this.sel);
    container.appendChild(this.root);
  }

  setVisible(on: boolean) {
    if (on === this.shown) return;
    this.shown = on;
    this.root.style.display = on ? "" : "none";
  }

  setLabels(labels: LabelDesc[], tracked: TrackedDesc[]) {
    this.labels = labels;
    this.tracked = tracked;
  }

  private element(l: LabelDesc): El {
    let e = this.els.get(l.id);
    if (e) return e;
    const root = document.createElement("div");
    root.className = `hl ${l.kind < 0 ? "hl-district" : (KIND_CLASS[l.kind] ?? "")}`;
    const title = document.createElement("div");
    title.className = "hl-title";
    const body = document.createElement("div");
    body.className = "hl-body";
    const stem = document.createElement("i");
    stem.className = "hl-stem";
    root.append(title, body, stem);
    root.style.display = "none";
    this.root.appendChild(root);
    e = { root, title, body, sig: "", w: 132, h: 40 };
    this.els.set(l.id, e);
    return e;
  }

  update(
    project: Projector,
    fade: number,
    focusDepth: number,
    palette: PaletteId,
    selected: { x: number; y: number; z: number } | null
  ) {
    if (!this.shown) return;
    if (palette !== this.paletteId) {
      this.paletteId = palette;
      this.colors = PALETTES[palette];
    }
    const W = this.root.clientWidth, H = this.root.clientHeight;
    this.root.style.opacity = String(Math.min(1, Math.max(0, (fade - 0.4) / 0.5)));

    // Project, drop what is off screen or far behind the focus, then place greedily by priority.
    type P = { l: LabelDesc; x: number; y: number; depth: number; score: number };
    const cand: P[] = [];
    for (const l of this.labels) {
      const p = project(l.x, l.y, l.z);
      if (!p || p.x < -20 || p.x > W + 20 || p.y < 30 || p.y > H + 10) continue;
      if (p.depth > focusDepth * 4.2) continue;
      cand.push({ l, x: p.x, y: p.y, depth: p.depth, score: l.priority * 10 - p.depth / Math.max(1, focusDepth) });
    }
    cand.sort((a, b) => b.score - a.score);
    const taken: { x0: number; y0: number; x1: number; y1: number }[] = [];
    const used = new Set<string>();
    for (const c of cand) {
      if (used.size >= MAX_LABELS) break;
      const e = this.element(c.l);
      const sig = c.l.title + "|" + c.l.lines.join("|");
      if (sig !== e.sig) {
        e.sig = sig;
        e.title.textContent = c.l.title;
        e.body.textContent = "";
        for (const t of c.l.lines) {
          const row = document.createElement("div");
          row.textContent = t;
          e.body.appendChild(row);
        }
        e.w = Math.min(190, Math.max(96, 8 + c.l.title.length * 6.4));
        e.h = 18 + c.l.lines.length * 13;
      }
      const x0 = c.x - e.w / 2, y1 = c.y - 10, y0 = y1 - e.h;
      if (taken.some((t) => x0 < t.x1 + 4 && x0 + e.w > t.x0 - 4 && y0 < t.y1 + 4 && y1 > t.y0 - 4)) continue;
      taken.push({ x0, y0, x1: x0 + e.w, y1 });
      used.add(c.l.id);
      const s = Math.max(0.72, Math.min(1.08, (focusDepth * 1.1) / c.depth));
      e.root.style.display = "";
      e.root.style.transform = `translate(${Math.round(c.x)}px, ${Math.round(c.y)}px) translate(-50%, -100%) translateY(-10px) scale(${s.toFixed(3)})`;
    }
    for (const [id, e] of this.els) {
      if (!used.has(id)) e.root.style.display = "none";
    }
    // Retire elements whose label no longer exists, so the pool cannot grow without bound.
    if (this.els.size > 120) {
      const live = new Set(this.labels.map((l) => l.id));
      for (const [id, e] of this.els) {
        if (!live.has(id)) {
          e.root.remove();
          this.els.delete(id);
        }
      }
    }

    // Tracked clusters
    const seen = new Set<string>();
    const states = [this.colors.neutral, this.colors.light, this.colors.serious, this.colors.recovered, this.colors.dead];
    for (const t of this.tracked) {
      const p = project(t.x, t.y, t.z);
      if (!p || p.x < 0 || p.x > W || p.y < 0 || p.y > H || p.depth > focusDepth * 3) continue;
      let el = this.people.get(t.id);
      if (!el) {
        el = document.createElement("div");
        el.className = "hl-person";
        el.title = "Tracked contact cluster (sample)";
        el.innerHTML = "<b></b><u></u>";
        this.root.appendChild(el);
        this.people.set(t.id, el);
      }
      el.style.setProperty("--c", states[t.state] ?? states[0]!);
      el.style.display = "";
      el.style.transform = `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px) translate(-50%, -50%)`;
      seen.add(t.id);
    }
    for (const [id, el] of this.people) if (!seen.has(id)) el.style.display = "none";

    // Selection bracket
    if (selected) {
      const p = project(selected.x, selected.y, selected.z);
      if (p) {
        this.sel.style.display = "";
        this.sel.style.transform = `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px) translate(-50%, -50%)`;
      } else this.sel.style.display = "none";
    } else this.sel.style.display = "none";
  }

  dispose() {
    this.root.remove();
    this.els.clear();
    this.people.clear();
  }
}
