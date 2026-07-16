"use client";

import { useEffect, useState } from "react";

const MOBILE_MAX_WIDTH = 768;

/** Narrow viewport — matches Tailwind `md` breakpoint. */
export function useMobileViewport(breakpoint = MOBILE_MAX_WIDTH): boolean {
  const [mobile, setMobile] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${breakpoint}px)`);
    const apply = () => setMobile(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [breakpoint]);

  return mobile;
}

/** OSIRIS-style mobile — narrow or landscape phone. */
export function useIsMobileConsole(): boolean {
  const [mobile, setMobile] = useState(false);

  useEffect(() => {
    const apply = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      setMobile(w < MOBILE_MAX_WIDTH || (h < 500 && w < 1024));
    };
    apply();
    window.addEventListener("resize", apply);
    window.addEventListener("orientationchange", apply);
    return () => {
      window.removeEventListener("resize", apply);
      window.removeEventListener("orientationchange", apply);
    };
  }, []);

  return mobile;
}
