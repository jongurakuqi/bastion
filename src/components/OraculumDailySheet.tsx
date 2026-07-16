"use client";

import dynamic from "next/dynamic";
import MobileConsoleSheet from "@/components/MobileConsoleSheet";
import { NEWS_PRODUCT } from "@/lib/brand";

const NewsPanel = dynamic(() => import("@/components/NewsPanel"), { ssr: false });

type Props = {
  open: boolean;
  onClose: () => void;
  isMobile: boolean;
};

export default function OraculumDailySheet({ open, onClose, isMobile }: Props) {
  if (isMobile) {
    return (
      <MobileConsoleSheet
        open={open}
        onClose={onClose}
        title={NEWS_PRODUCT.name}
        subtitle="World in Brief"
        ariaLabel={NEWS_PRODUCT.name}
      >
        <NewsPanel embedded />
      </MobileConsoleSheet>
    );
  }

  if (!open) return null;

  return (
    <>
      <button
        type="button"
        aria-label="Close brief"
        className="oraculum-daily-backdrop oraculum-daily-backdrop-desktop mobile-drawer-backdrop mobile-drawer-backdrop-open"
        onClick={onClose}
      />
      <aside
        className="oraculum-daily-sheet-desktop osiris-slideout glass-panel pointer-events-auto"
        role="dialog"
        aria-modal="true"
        aria-label={NEWS_PRODUCT.name}
      >
        <header className="osiris-slideout-head oraculum-daily-head">
          <div className="min-w-0">
            <h2>{NEWS_PRODUCT.name}</h2>
            <p className="oraculum-daily-sub">World in Brief</p>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="osiris-slideout-close"
          >
            ×
          </button>
        </header>
        <div className="osiris-slideout-body oraculum-daily-body styled-scrollbar">
          <NewsPanel embedded />
        </div>
      </aside>
    </>
  );
}
