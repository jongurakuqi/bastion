"use client";

import MobileConsoleSheet from "@/components/MobileConsoleSheet";

type Props = {
  open: boolean;
  onClose: () => void;
  isMobile: boolean;
  ariaLabel: string;
  children: React.ReactNode;
};

export default function AssessmentDetailSheet({
  open,
  onClose,
  isMobile,
  ariaLabel,
  children,
}: Props) {
  if (isMobile) {
    return (
      <MobileConsoleSheet open={open} onClose={onClose} title={ariaLabel} keepAlive>
        <div className="assessment-detail-content">{children}</div>
      </MobileConsoleSheet>
    );
  }

  if (!open) return null;

  return (
    <>
      <button
        type="button"
        aria-label="Close assessment"
        className="assessment-detail-backdrop assessment-detail-backdrop-desktop mobile-drawer-backdrop mobile-drawer-backdrop-open"
        onClick={onClose}
      />
      <aside
        className="assessment-detail-sheet-desktop glass-panel pointer-events-auto"
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel}
      >
        <div className="assessment-detail-sheet-top assessment-detail-sheet-top-desktop">
          <button
            type="button"
            onClick={onClose}
            className="assessment-detail-close assessment-detail-close-desktop osiris-slideout-close"
            aria-label="Close"
          >
            ×
          </button>
        </div>
        <div className="assessment-detail-body-desktop styled-scrollbar">{children}</div>
      </aside>
    </>
  );
}
