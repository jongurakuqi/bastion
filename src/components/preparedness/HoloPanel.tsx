"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";

import { foldForAttention, type PanelKind } from "@/lib/ui/panel-attention";
import { setPanelPrefs, usePrefs, type PanelPrefs } from "@/lib/ui/prefs";

/**
 * One panel chrome for every screen: translucent, glowing hairline, monospace title.
 * Draggable by its header, collapsible, remembers where it was left, and never lets the
 * open panels together cover more than COVERAGE_CAP of the window.
 */

export const COVERAGE_CAP = 0.3;
const HEAD_H = 38;
const TOP_SAFE = 48;
const BOTTOM_SAFE = 26;

type Entry = {
  el: HTMLElement;
  kind: PanelKind;
  pinned: boolean;
  touched: number;
  collapsed: () => boolean;
  collapse: () => void;
};

const registry = new Map<string, Entry>();
let pendingEnforce = 0;

function area(e: Entry) {
  const w = e.el.offsetWidth;
  const h = e.collapsed() ? HEAD_H : e.el.offsetHeight;
  return w * h;
}

/**
 * The panel the user just attended to stays. Every other work panel folds.
 * Chrome (the layer list and the legend) stays, because it is how the map is read.
 * Returns the ids that were folded.
 */
function attend(id: string) {
  const snapshot = [...registry.entries()].map(([panelId, e]) => ({
    id: panelId,
    kind: e.kind,
    collapsed: e.collapsed(),
  }));
  const mine = registry.get(id);
  if (mine) mine.touched = performance.now();
  for (const otherId of foldForAttention(id, snapshot)) registry.get(otherId)?.collapse();
}

/** Collapse the least recently used panels until the open ones fit in the cap. */
function enforceCoverage() {
  // The panel the user touched last is never the one that gives way.
  let keepId = "";
  let newest = -1;
  for (const [id, e] of registry) {
    if (e.touched > newest) {
      newest = e.touched;
      keepId = id;
    }
  }
  const cap = COVERAGE_CAP * window.innerWidth * window.innerHeight;
  let total = 0;
  for (const e of registry.values()) total += area(e);
  if (total <= cap) return;
  const candidates = [...registry.entries()]
    .filter(([id, e]) => id !== keepId && !e.pinned && !e.collapsed())
    .sort((a, b) => a[1].touched - b[1].touched);
  for (const [, e] of candidates) {
    if (total <= cap) break;
    total -= area(e) - e.el.offsetWidth * HEAD_H;
    e.collapse();
  }
}

function overlaps(a: DOMRect, x: number, y: number, w: number, h: number) {
  return x < a.right - 1 && x + w > a.left + 1 && y < a.bottom - 1 && y + h > a.top + 1;
}

/** Move a new panel left, then down, until it no longer sits on another panel. */
function placeFree(id: string, el: HTMLElement) {
  const w = el.offsetWidth;
  const h = Math.min(el.offsetHeight, 260);
  const others = [...registry.entries()].filter(([k]) => k !== id).map(([, e]) => e.el.getBoundingClientRect());
  const x0 = el.offsetLeft;
  const y0 = el.offsetTop;
  let x = x0;
  let y = y0;
  for (let i = 0; i < 24 && others.some((o) => overlaps(o, x, y, w, h)); i++) {
    x -= w + 10;
    if (x < 4) {
      x = x0;
      y += 44;
    }
  }
  const p = clampPos(x, y, w, h);
  if (p.x !== x0) el.style.left = `${p.x}px`;
  if (p.y !== y0) el.style.top = `${p.y}px`;
}

function scheduleEnforce() {
  cancelAnimationFrame(pendingEnforce);
  pendingEnforce = requestAnimationFrame(enforceCoverage);
}

/** Current share of the window covered by open panels (for tests and the shortcuts overlay). */
export function panelCoverage(): number {
  let total = 0;
  for (const e of registry.values()) total += area(e);
  return total / (window.innerWidth * window.innerHeight);
}

/* Window size as an external store, so default positions follow the window. */
let vp = { w: 1280, h: 720 };
const vpListeners = new Set<() => void>();
function readVp() {
  if (vp.w !== window.innerWidth || vp.h !== window.innerHeight) vp = { w: window.innerWidth, h: window.innerHeight };
  return vp;
}
function subscribeVp(fn: () => void) {
  const on = () => {
    readVp();
    fn();
  };
  vpListeners.add(fn);
  window.addEventListener("resize", on);
  return () => {
    vpListeners.delete(fn);
    window.removeEventListener("resize", on);
  };
}
function useViewport() {
  return useSyncExternalStore(subscribeVp, readVp, () => vp);
}

type Props = {
  id: string;
  title: string;
  /**
   * chrome stays up while the user works. work yields as soon as they attend to a different panel.
   */
  kind?: PanelKind;
  /** Changes when the user asks for this panel again (a new building, a new tool). Opens it and folds the rest. */
  summonKey?: string;
  /** Short badge shown after the title (e.g. a count). */
  badge?: string;
  width?: number;
  defaultPos: (vw: number, vh: number, width: number) => { x: number; y: number };
  defaultCollapsed?: boolean;
  /** Never folded automatically to make room (the legend). */
  pinned?: boolean;
  /** Upper bound for the body height, when the layout around the panel limits it. */
  maxBody?: (vw: number, vh: number) => number;
  onClose?: () => void;
  closeLabel?: string;
  className?: string;
  children: ReactNode;
};

function clampPos(x: number, y: number, w: number, h: number) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  return {
    x: Math.max(4, Math.min(vw - w - 4, x)),
    y: Math.max(TOP_SAFE, Math.min(vh - h - BOTTOM_SAFE, y)),
  };
}

export default function HoloPanel({
  id,
  title,
  kind = "work",
  summonKey,
  badge,
  width = 280,
  defaultPos,
  defaultCollapsed = false,
  pinned = false,
  maxBody,
  onClose,
  closeLabel = "Close panel",
  className,
  children,
}: Props) {
  const prefs = usePrefs();
  const rootRef = useRef<HTMLElement>(null);
  const drag = useRef<{ dx: number; dy: number; moved: boolean } | null>(null);

  const { w: vw, h: vh } = useViewport();
  const base: PanelPrefs = {
    ...defaultPos(vw, vh, width),
    collapsed: defaultCollapsed,
  };
  const saved = prefs.panels[id];
  const x = saved?.x ?? base.x;
  const y = saved?.y ?? base.y;
  // Folded to make room for another panel: temporary, never written to storage.
  const [autoFolded, setAutoFolded] = useState(false);
  const userCollapsed = saved?.collapsed ?? base.collapsed;
  // A new request opens the panel even when a previous visit left it folded. A later Fold sticks until the next request.
  const [summonHold, setSummonHold] = useState<string | null>(null);
  if (summonKey) {
    const openTag = `open:${summonKey}`;
    const shutTag = `shut:${summonKey}`;
    if (summonHold !== openTag && summonHold !== shutTag) setSummonHold(openTag);
  }
  const heldOpen = Boolean(summonKey && summonHold === `open:${summonKey}`);
  const collapsed = !heldOpen && (userCollapsed || autoFolded);
  const collapsedRef = useRef(collapsed);
  const baseRef = useRef(base);
  useEffect(() => {
    collapsedRef.current = collapsed;
    baseRef.current = base;
  });

  const collapse = useCallback(() => {
    if (summonKey) setSummonHold(`shut:${summonKey}`);
    setAutoFolded(true);
  }, [summonKey]);

  const hadSaved = useRef(Boolean(saved));
  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    // First appearance with no remembered spot: slide to the nearest free place so panels never stack.
    if (!hadSaved.current) placeFree(id, el);
    registry.set(id, {
      el,
      kind,
      pinned,
      touched: performance.now(),
      collapsed: () => collapsedRef.current,
      collapse,
    });
    if (kind === "work" && !collapsedRef.current) attend(id);
    const ro = new ResizeObserver(() => scheduleEnforce());
    ro.observe(el);
    scheduleEnforce();
    return () => {
      ro.disconnect();
      registry.delete(id);
    };
  }, [id, collapse, pinned, kind]);

  // A new request (another building, another tool) opens this panel and folds the work the user left.
  useLayoutEffect(() => {
    if (!summonKey) return;
    collapsedRef.current = false;
    attend(id);
  }, [summonKey, id]);

  // Keep the panel on screen when the window shrinks.
  useEffect(() => {
    const onResize = () => {
      const el = rootRef.current;
      if (!el) return;
      const p = clampPos(el.offsetLeft, el.offsetTop, el.offsetWidth, HEAD_H);
      if (p.x !== el.offsetLeft || p.y !== el.offsetTop) {
        el.style.left = `${p.x}px`;
        el.style.top = `${p.y}px`;
      }
      scheduleEnforce();
    };
    window.addEventListener("resize", onResize);
    onResize();
    return () => window.removeEventListener("resize", onResize);
  }, [id]);

  const touch = (ev?: React.PointerEvent<HTMLElement>) => {
    if (ev && (ev.target as HTMLElement).closest("button")) return;
    const e = registry.get(id);
    if (e) e.touched = performance.now();
    if (kind === "work" && !collapsedRef.current) attend(id);
  };

  const onPointerDown = (ev: React.PointerEvent<HTMLElement>) => {
    if ((ev.target as HTMLElement).closest("button")) return;
    const el = rootRef.current;
    if (!el || ev.button !== 0) return;
    touch();
    drag.current = { dx: ev.clientX - el.offsetLeft, dy: ev.clientY - el.offsetTop, moved: false };
    ev.currentTarget.setPointerCapture(ev.pointerId);
    el.classList.add("is-dragging");
  };

  const onPointerMove = (ev: React.PointerEvent<HTMLElement>) => {
    const d = drag.current;
    const el = rootRef.current;
    if (!d || !el) return;
    d.moved = true;
    const p = clampPos(ev.clientX - d.dx, ev.clientY - d.dy, el.offsetWidth, HEAD_H);
    el.style.left = `${p.x}px`;
    el.style.top = `${p.y}px`;
  };

  const endDrag = (ev: React.PointerEvent<HTMLElement>) => {
    const d = drag.current;
    const el = rootRef.current;
    drag.current = null;
    el?.classList.remove("is-dragging");
    if (!d || !el) return;
    if (ev.currentTarget.hasPointerCapture(ev.pointerId)) ev.currentTarget.releasePointerCapture(ev.pointerId);
    if (d.moved) setPanelPrefs(id, { x: el.offsetLeft, y: el.offsetTop }, baseRef.current);
  };

  const toggle = () => {
    const opening = collapsed;
    if (summonKey) setSummonHold(opening ? `open:${summonKey}` : `shut:${summonKey}`);
    const e = registry.get(id);
    if (e) e.touched = performance.now();
    if (autoFolded) setAutoFolded(false);
    const el = rootRef.current;
    setPanelPrefs(
      id,
      { collapsed: autoFolded ? false : !userCollapsed, ...(el ? { x: el.offsetLeft, y: el.offsetTop } : {}) },
      base,
    );
    if (opening) {
      collapsedRef.current = false;
      if (kind === "work") attend(id);
      scheduleEnforce();
    }
  };

  const bodyMax = Math.max(
    96,
    Math.min(
      Math.floor((COVERAGE_CAP * vw * vh) / width) - HEAD_H,
      Math.floor(vh * 0.56),
      maxBody ? maxBody(vw, vh) : Infinity,
    ),
  );

  return (
    <section
      ref={rootRef}
      className={`holo-panel${collapsed ? " is-collapsed" : ""}${className ? ` ${className}` : ""}`}
      style={{ left: x, top: y, width, ["--holo-body-max" as string]: `${bodyMax}px` }}
      aria-label={title}
      onPointerDown={touch}
    >
      <header
        className="holo-panel-head"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onDoubleClick={toggle}
        title="Drag to move. Double-click to collapse."
      >
        <span className="holo-panel-grip" aria-hidden="true" />
        <span className="holo-panel-title" title={title}>
          {title}
        </span>
        {badge ? (
          <span className="holo-panel-badge" title={badge}>
            {badge}
          </span>
        ) : null}
        <button
          type="button"
          className="holo-panel-btn"
          onClick={toggle}
          aria-expanded={!collapsed}
          aria-label={collapsed ? `Expand ${title}` : `Collapse ${title}`}
          data-tip={collapsed ? "Expand" : "Collapse"}
        >
          {collapsed ? "Open" : "Fold"}
        </button>
        {onClose ? (
          <button
            type="button"
            className="holo-panel-btn holo-panel-close"
            onClick={onClose}
            aria-label={closeLabel}
            data-tip="Close"
          >
            Close
          </button>
        ) : null}
      </header>
      <div className="holo-panel-fold" aria-hidden={collapsed}>
        <div className="holo-panel-body styled-scrollbar">{children}</div>
      </div>
    </section>
  );
}
