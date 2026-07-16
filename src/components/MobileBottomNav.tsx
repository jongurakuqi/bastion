"use client";

import { NEWS_PRODUCT } from "@/lib/brand";

/** Drawer tabs — INTEL opens the news sheet directly. */
export type MobilePanelTab = "layers" | "markets" | "maritime" | "map";

type Props = {
  active: MobilePanelTab | null;
  /** Map tab highlighted when no drawer / intel sheet is open. */
  mapFocused?: boolean;
  onSelect: (tab: MobilePanelTab) => void;
  onOpenIntel: () => void;
  intelOpen?: boolean;
  activeLayerCount?: number;
};

const TABS: {
  id: MobilePanelTab | "intel";
  label: string;
  icon: React.ReactNode;
  badge?: number;
}[] = [
  {
    id: "layers",
    label: "Layers",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
        <path
          d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    id: "markets",
    label: "Markets",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
        <path d="M4 18V8M8 18V4M12 18v-6M16 18V10M20 18V6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: "intel",
    label: "Intel",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
        <rect x="4" y="5" width="16" height="14" rx="1" stroke="currentColor" strokeWidth="1.4" />
        <path d="M8 9h8M8 13h5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: "maritime",
    label: "Corridors",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
        <path d="M4 12h16M8 8l-4 4 4 4M16 8l4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    id: "map",
    label: "Map",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
        <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="1.5" />
        <path d="M20 20l-3.5-3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    ),
  },
];

export default function MobileBottomNav({
  active,
  mapFocused = false,
  onSelect,
  onOpenIntel,
  intelOpen,
  activeLayerCount = 0,
}: Props) {
  return (
    <nav className="mobile-nav pointer-events-auto" aria-label="Mobile console navigation">
      <div className="mobile-nav-inner">
        {TABS.map((tab) => {
          const isIntel = tab.id === "intel";
          const isActive = isIntel
            ? Boolean(intelOpen)
            : tab.id === "map"
              ? mapFocused
              : active === tab.id;
          const badge = tab.id === "layers" && activeLayerCount > 0 ? activeLayerCount : undefined;

          return (
            <button
              key={tab.label}
              type="button"
              onClick={() => {
                if (isIntel) {
                  onOpenIntel();
                  return;
                }
                onSelect(tab.id as MobilePanelTab);
              }}
              className={`mobile-nav-btn ${isActive ? "mobile-nav-btn-active" : ""}`}
              aria-pressed={isActive}
              aria-label={isIntel ? `Open ${NEWS_PRODUCT.name}` : tab.label}
            >
              <span className="mobile-nav-icon-wrap">
                {tab.icon}
                {badge != null && (
                  <span className="mobile-nav-badge">{badge}</span>
                )}
              </span>
              <span className="mobile-nav-label">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
