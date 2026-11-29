"use client";

import { useEffect, useMemo, useState } from "react";

import ContextMenu from "@/components/ui/ContextMenu";
import NowBar from "@/components/ui/NowBar";
import { openMenu, personActions, type MenuState } from "@/lib/ui/contextMenu";
import { browserClock, createToasts, type ToastView } from "@/lib/ui/toast";
import { haptic } from "@/lib/ui/press";

const SPEEDS = [
  { value: 60, label: "1 min/s" },
  { value: 900, label: "15 min/s" },
  { value: 3600, label: "1 h/s" },
  { value: 21600, label: "6 h/s" },
  { value: 86400, label: "1 day/s" },
];

export default function InteractionReview() {
  const toasts = useMemo(() => createToasts(browserClock), []);
  const [toast, setToast] = useState<ToastView | null>(null);
  const [playing, setPlaying] = useState(false);
  const [scale, setScale] = useState(3600);
  const [clock, setClock] = useState(6 * 3600);
  const [on, setOn] = useState(false);
  const [tab, setTab] = useState<"idle" | "pressed">("idle");
  const [useful, setUseful] = useState(12);
  const [menu, setMenu] = useState<MenuState | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => toasts.subscribe(setToast), [toasts]);

  return (
    <main style={{ minHeight: "100vh", background: "#070b0d", color: "#eef4f3", padding: "32px 24px 140px", fontFamily: "var(--bx-font-sans), sans-serif" }}>
      <h1 style={{ fontSize: 28, fontWeight: 560, margin: "0 0 8px" }}>Interaction</h1>
      <p style={{ color: "#8f9a9e", maxWidth: 640, marginTop: 0 }}>
        Every control on this page uses the shared press, toast, and motion tokens. Teal is only the play button and the switch when it is on.
      </p>
      <section style={{ display: "flex", flexWrap: "wrap", gap: 12, marginBottom: 20 }}>
        <button type="button" className="ix-play" aria-label="Primary" onPointerDown={() => haptic("impact")} onClick={() => toasts.push({ message: "Run saved" })}>
          Go
        </button>
        <button type="button" style={{ minHeight: 44, padding: "0 16px" }} onClick={() => toasts.push({ message: "Couldn't reach the hospital registry", actionLabel: "Retry", onAction: () => undefined })}>
          Neutral
        </button>
        <button type="button" disabled style={{ minHeight: 44, padding: "0 16px" }}>
          Disabled
        </button>
        <button type="button" aria-busy={loading} style={{ minHeight: 44, padding: "0 16px" }} onClick={() => setLoading((value) => !value)}>
          {loading ? "Loading" : "Load"}
        </button>
        <button type="button" role="switch" className="ix-switch" aria-checked={on} onPointerDown={() => haptic("selection")} onClick={() => setOn((value) => !value)}>
          <span className="ix-switch-track"><span className="ix-switch-thumb" /></span>
          Schools
        </button>
      </section>
      <div role="tablist" aria-label="Review states" style={{ display: "flex", gap: 8, marginBottom: 16 }}>
        {(["idle", "pressed"] as const).map((item) => (
          <button key={item} type="button" role="tab" aria-selected={tab === item} style={{ minHeight: 44, padding: "0 16px" }} onPointerDown={() => haptic("selection")} onClick={() => setTab(item)}>
            {item}
          </button>
        ))}
      </div>
      <button
        type="button"
        aria-pressed={useful % 2 === 0}
        style={{ minHeight: 44, padding: "0 16px" }}
        onPointerDown={() => haptic("selection")}
        onClick={() => setUseful((count) => count + (useful % 2 === 0 ? -1 : 1))}
      >
        Useful <span className="ix-count">{useful}</span>
      </button>
      <button
        type="button"
        style={{ minHeight: 44, marginLeft: 12, padding: "0 16px" }}
        onContextMenu={(event) => {
          event.preventDefault();
          setMenu(openMenu(event.clientX, event.clientY, personActions()));
        }}
        onClick={(event) => setMenu(openMenu(event.clientX, event.clientY, personActions()))}
      >
        Open menu
      </button>
      <label style={{ display: "block", marginTop: 16 }}>
        <span className="ix-kicker">Search</span>
        <input aria-label="Search" placeholder="Focus me" style={{ display: "block", marginTop: 6, minHeight: 44, width: 280, padding: "0 12px" }} />
      </label>
      {toast && (
        <div className="ix-toast" role="status">
          <span>{toast.message}</span>
          {toast.actionLabel && (
            <button type="button" onClick={() => toasts.act()}>
              {toast.actionLabel}
            </button>
          )}
        </div>
      )}
      <ContextMenu menu={menu} onChoose={(id) => toasts.push({ message: id === "report" ? "Noted" : "Useful" })} onClose={() => setMenu(null)} />
      <NowBar
        name="Singapore Importation Drill"
        clock={`T+ ${String(Math.floor(clock / 3600)).padStart(2, "0")}:00:00`}
        playing={playing}
        scale={scale}
        speeds={SPEEDS}
        onPlay={() => setPlaying((value) => !value)}
        onScale={setScale}
        onStep={(seconds) => setClock((value) => Math.max(0, value + seconds))}
      />
    </main>
  );
}
