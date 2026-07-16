"use client";

type Props = {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  ariaLabel?: string;
  children: React.ReactNode;
  /** Keep mounted when closed for smooth reopen (OSIRIS-style). */
  keepAlive?: boolean;
  /** Sheet without title row — content supplies its own chrome. */
  bare?: boolean;
};

/** Unified OSIRIS-style mobile bottom sheet — one look for every console panel. */
export default function MobileConsoleSheet({
  open,
  onClose,
  title,
  subtitle,
  ariaLabel,
  children,
  keepAlive = true,
  bare = false,
}: Props) {
  if (!keepAlive && !open) return null;

  return (
    <>
      <button
        type="button"
        aria-label="Close panel"
        className={`osiris-mobile-backdrop ${open ? "osiris-mobile-backdrop-open" : ""}`}
        onClick={onClose}
        tabIndex={open ? 0 : -1}
      />
      <div
        className={`osiris-mobile-sheet panel ${open ? "osiris-mobile-sheet-open" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel ?? title}
        aria-hidden={!open}
      >
        <div className="osiris-mobile-sheet-handle" aria-hidden />
        {!bare && (
          <header className="osiris-mobile-sheet-header">
            <div className="min-w-0">
              <h2 className="osiris-mobile-sheet-title">{title}</h2>
              {subtitle ? <p className="osiris-mobile-sheet-sub">{subtitle}</p> : null}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="osiris-mobile-sheet-close mobile-touch-target"
              aria-label="Close"
            >
              ×
            </button>
          </header>
        )}
        <div className="osiris-mobile-sheet-body styled-scrollbar">{children}</div>
      </div>
    </>
  );
}
