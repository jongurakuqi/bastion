"use client";

import { useEffect, useRef } from "react";
import type { ShipCategory } from "@/lib/ship-categories";
import { drawCategoryShipIcon } from "@/lib/ship-icon-draw";

type Props = {
  category: ShipCategory;
  size?: number;
  className?: string;
};

export function ShipCategoryIcon({ category, size = 32, className }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const dpr = typeof window !== "undefined" ? Math.min(2, window.devicePixelRatio || 1) : 1;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    canvas.style.width = `${size}px`;
    canvas.style.height = `${size}px`;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawCategoryShipIcon(ctx, category, size);
  }, [category, size]);

  return (
    <canvas
      ref={ref}
      aria-hidden
      className={className}
      style={{ display: "block", flexShrink: 0 }}
    />
  );
}
