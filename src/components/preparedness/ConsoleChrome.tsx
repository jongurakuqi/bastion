"use client";

import { memo, useLayoutEffect, useRef } from "react";
import BastionLogo from "@/components/BastionLogo";
import { BRAND } from "@/lib/brand";

/** Same chrome placement as Maritime ConsoleChrome. */
function ConsoleChrome() {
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
      <span className="stellar-console-live">
        <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
        LIVE
      </span>
    </header>
  );
}

export default memo(ConsoleChrome);
