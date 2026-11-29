"use client";

import { memo, useLayoutEffect, useRef, type ReactNode } from "react";
import BastionLogo from "@/components/BastionLogo";
import { BRAND } from "@/lib/brand";

type Props = {
  /** Next to the brand: scenario name, clock, pause and speed. */
  left?: ReactNode;
  /** Middle of the bar: the "go to" search. */
  center?: ReactNode;
  /** Right end: panel tabs and the Briefing button. */
  right?: ReactNode;
};

/** Same chrome placement as Maritime ConsoleChrome. */
function ConsoleChrome({ left, center, right }: Props) {
  const ref = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const sync = () => {
      document.documentElement.style.setProperty("--console-chrome-h", `${el.offsetHeight}px`);
    };
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <header ref={ref} className="stellar-console-header fixed inset-x-0 top-0 z-50">
      <div className="stellar-console-brand">
        <BastionLogo size={18} className="text-[var(--accent)]" />
        <span className="stellar-console-tagline">{BRAND.tagline}</span>
      </div>
      {left && <div className="bastion-chrome-left">{left}</div>}
      {center && <div className="bastion-chrome-center">{center}</div>}
      {right && <div className="bastion-chrome-right">{right}</div>}
    </header>
  );
}

export default memo(ConsoleChrome);
