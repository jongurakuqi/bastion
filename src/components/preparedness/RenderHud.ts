/**
 * Small developer overlay. Toggle with the backtick key.
 * fps, frame time, hologram draw calls, GPU memory, tiles loading, camera band.
 */

import type { MapCamera } from "./map-camera";
import type { HologramCityLayer } from "./HologramCityLayer";

export function mountRenderHud(camera: MapCamera, holo: () => HologramCityLayer | null): () => void {
  const root = document.createElement("div");
  root.className = "bastion-hud";
  root.hidden = true;
  root.setAttribute("aria-hidden", "true");
  Object.assign(root.style, {
    position: "absolute",
    right: "92px",
    bottom: "168px",
    zIndex: "40",
    padding: "8px 10px",
    font: "11px/1.45 ui-monospace, SFMono-Regular, Menlo, monospace",
    color: "#c9d4e4",
    background: "rgba(6, 10, 16, 0.82)",
    border: "1px solid rgba(120, 150, 180, 0.35)",
    borderRadius: "6px",
    pointerEvents: "none",
    whiteSpace: "pre",
  });
  camera.map.getContainer().appendChild(root);

  let on = false;
  let frames = 0;
  let last = performance.now();
  let fps = 0;
  let frameMs = 0;
  let worst = 0;
  let raf = 0;

  const tick = (now: number) => {
    const dt = now - last;
    last = now;
    frames++;
    if (dt > 0 && dt < 500) {
      frameMs = dt;
      if (dt > worst) worst = dt;
      fps = fps === 0 ? 1000 / dt : fps * 0.9 + (1000 / dt) * 0.1;
    }
    if (on && frames % 8 === 0) paint();
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);

  const paint = () => {
    const v = camera.view;
    const h = holo();
    const alt = v.altitude >= 1000 ? `${(v.altitude / 1000).toFixed(v.altitude >= 10000 ? 0 : 1)} km` : `${Math.round(v.altitude)} m`;
    root.textContent = [
      `${fps.toFixed(0)} fps   ${frameMs.toFixed(1)} ms   worst ${worst.toFixed(1)} ms`,
      `draws ${h ? h.draws : "—"}   gpu ${h ? h.stats.gpuMb : "—"} MB   holo ${h ? h.frameMs.toFixed(1) : "—"} ms`,
      `tiles ${h ? h.stats.tiles : "—"}   loading ${h ? h.stats.loading : "—"}`,
      `${v.band}  blend ${v.blend.toFixed(2)}   ${alt}`,
      v.people === 1 ? "1 dot = 1 person" : `1 dot = ${v.people.toLocaleString("en-US")} people`,
    ].join("\n");
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.key !== "`" || e.metaKey || e.ctrlKey || e.altKey) return;
    const el = e.target as HTMLElement | null;
    if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable)) return;
    on = !on;
    root.hidden = !on;
    if (on) {
      worst = 0;
      paint();
    }
  };
  window.addEventListener("keydown", onKey);

  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener("keydown", onKey);
    root.remove();
  };
}
