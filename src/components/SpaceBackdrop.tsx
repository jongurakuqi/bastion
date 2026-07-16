"use client";

import { useEffect, useRef } from "react";

type Star = {
  x: number;
  y: number;
  z: number;
  r: number;
  phase: number;
  twinkle: number;
  warmth: number;
  alpha: number;
};

type Intensity = "default" | "immersive";

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildStarField(count: number, seed: number): Star[] {
  const rand = mulberry32(seed);
  const stars: Star[] = [];

  for (let i = 0; i < count; i += 1) {
    const z = rand() ** 1.6;
    stars.push({
      x: rand(),
      y: rand(),
      z,
      r: 0.35 + z * 1.15 + rand() * (z > 0.82 ? 0.9 : 0.25),
      phase: rand() * Math.PI * 2,
      twinkle: rand() < 0.22 ? 0.4 + rand() * 1.4 : 0.05 + rand() * 0.15,
      warmth: rand() * 2 - 1,
      alpha: 0.12 + z * 0.55 + rand() * 0.25,
    });
  }

  return stars.sort((a, b) => a.z - b.z);
}

function starColor(warmth: number, alpha: number): string {
  const t = (warmth + 1) / 2;
  const r = Math.round(210 + t * 45);
  const g = Math.round(220 + t * 20);
  const b = Math.round(255 - t * 35);
  return `rgba(${r},${g},${b},${alpha})`;
}

function drawSoftSpike(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 0.45;
  ctx.globalAlpha = 0.35;
  const len = size * 5.5;
  ctx.beginPath();
  ctx.moveTo(x - len, y);
  ctx.lineTo(x + len, y);
  ctx.moveTo(x, y - len);
  ctx.lineTo(x, y + len);
  ctx.stroke();
  ctx.restore();
}

/** Deep star field — depth parallax, soft twinkle, slow drift. */
export default function SpaceBackdrop({
  className = "",
  intensity = "default",
}: {
  className?: string;
  /** `immersive` — stronger cursor-linked sky for the access gate */
  intensity?: Intensity;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const starsRef = useRef<Star[]>([]);
  const pointerRef = useRef({ x: 0.5, y: 0.5 });
  const smoothRef = useRef({ x: 0.5, y: 0.5 });
  const velRef = useRef({ x: 0, y: 0 });
  const sizeRef = useRef({ w: 0, h: 0, dpr: 1 });
  const rafRef = useRef(0);
  const reducedRef = useRef(false);
  const runningRef = useRef(true);
  const intensityRef = useRef(intensity);
  intensityRef.current = intensity;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;

    reducedRef.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const immersive = intensityRef.current === "immersive";
    starsRef.current = buildStarField(immersive ? 640 : 520, immersive ? 0x5eead4 : 0x5a7e4c);

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      sizeRef.current = { w, h, dpr };
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const onPointer = (e: PointerEvent) => {
      pointerRef.current = {
        x: e.clientX / window.innerWidth,
        y: e.clientY / window.innerHeight,
      };
    };

    const onOrient = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null) return;
      const gx = Math.max(-28, Math.min(28, e.gamma)) / 28;
      const gy = Math.max(-18, Math.min(18, e.beta - 42)) / 18;
      pointerRef.current = {
        x: 0.5 + gx * 0.22,
        y: 0.5 + gy * 0.16,
      };
    };

    const onVis = () => {
      runningRef.current = document.visibilityState === "visible";
      if (runningRef.current && !reducedRef.current && rafRef.current === 0) {
        rafRef.current = requestAnimationFrame(loop);
      }
    };

    const draw = (timeMs: number) => {
      const { w, h } = sizeRef.current;
      if (w <= 0 || h <= 0) return;

      const deep = intensityRef.current === "immersive";
      const t = timeMs * 0.001;
      const smooth = smoothRef.current;
      const target = pointerRef.current;
      const ease = reducedRef.current ? 1 : deep ? 0.075 : 0.04;
      const prevX = smooth.x;
      const prevY = smooth.y;
      smooth.x += (target.x - smooth.x) * ease;
      smooth.y += (target.y - smooth.y) * ease;
      velRef.current.x = smooth.x - prevX;
      velRef.current.y = smooth.y - prevY;

      const driftAmp = deep ? 0.018 : 0.012;
      const driftX = reducedRef.current ? 0 : Math.sin(t * (deep ? 0.055 : 0.04)) * driftAmp;
      const driftY = reducedRef.current ? 0 : Math.cos(t * (deep ? 0.042 : 0.031)) * driftAmp * 0.75;
      const lookX = smooth.x - 0.5 + driftX;
      const lookY = smooth.y - 0.5 + driftY;
      const parallax = deep ? 118 : 64;
      const cursorPx = smooth.x * w;
      const cursorPy = smooth.y * h;

      const gx = w * (0.5 + lookX * (deep ? 0.14 : 0.04));
      const gy = h * (0.52 + lookY * (deep ? 0.12 : 0.03));
      const grad = ctx.createRadialGradient(gx, gy, 0, w * 0.5, h * 0.52, Math.max(w, h) * 0.78);
      grad.addColorStop(0, deep ? "#081018" : "#060b14");
      grad.addColorStop(0.45, "#03060c");
      grad.addColorStop(1, "#010204");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      const milky = ctx.createLinearGradient(
        w * (0.1 + lookX * 0.2),
        h * (0.05 + lookY * 0.15),
        w * (0.9 + lookX * 0.15),
        h * (0.95 + lookY * 0.1)
      );
      milky.addColorStop(0, "rgba(12, 18, 38, 0)");
      milky.addColorStop(0.38, `rgba(48, 56, 96, ${deep ? 0.1 : 0.07})`);
      milky.addColorStop(0.52, `rgba(88, 96, 140, ${deep ? 0.14 : 0.11})`);
      milky.addColorStop(0.66, "rgba(40, 48, 82, 0.06)");
      milky.addColorStop(1, "rgba(8, 12, 24, 0)");
      ctx.fillStyle = milky;
      ctx.fillRect(0, 0, w, h);

      if (deep && !reducedRef.current) {
        const aura = ctx.createRadialGradient(cursorPx, cursorPy, 0, cursorPx, cursorPy, Math.max(w, h) * 0.42);
        aura.addColorStop(0, "rgba(94, 234, 212, 0.055)");
        aura.addColorStop(0.35, "rgba(56, 120, 160, 0.04)");
        aura.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = aura;
        ctx.fillRect(0, 0, w, h);
      }

      const tealWash = ctx.createRadialGradient(
        w * (0.22 + lookX * 0.08),
        h * (0.78 + lookY * 0.06),
        0,
        w * 0.22,
        h * 0.78,
        w * 0.45
      );
      tealWash.addColorStop(0, `rgba(20, 80, 90, ${deep ? 0.09 : 0.06})`);
      tealWash.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = tealWash;
      ctx.fillRect(0, 0, w, h);

      const speed = Math.min(1, Math.hypot(velRef.current.x, velRef.current.y) * (deep ? 42 : 28));

      for (const star of starsRef.current) {
        const depth = 0.08 + star.z * 0.92;
        const layerShift = 1 - depth;
        let shiftX = lookX * layerShift * parallax;
        let shiftY = lookY * layerShift * parallax;

        // Near stars lean into the cursor — soft hypnosis, not a swirl.
        if (deep && !reducedRef.current && star.z > 0.55) {
          const pull = (star.z - 0.55) * 18;
          shiftX += lookX * pull;
          shiftY += lookY * pull;
        }

        const px = ((star.x * w + shiftX) % w + w) % w;
        const py = ((star.y * h + shiftY) % h + h) % h;

        let alpha = star.alpha * (0.55 + depth * 0.45);
        if (!reducedRef.current) {
          const scintillation =
            0.72 +
            0.28 * Math.sin(t * star.twinkle + star.phase) +
            0.08 * Math.sin(t * star.twinkle * 2.3 + star.phase * 1.7);
          alpha *= scintillation;
          if (deep) {
            const dx = (px - cursorPx) / w;
            const dy = (py - cursorPy) / h;
            const near = Math.max(0, 1 - Math.hypot(dx, dy) * 2.4);
            alpha *= 1 + near * 0.35 + speed * 0.12;
          }
        }

        const radius = star.r * (0.65 + depth * 0.55) * (deep && speed > 0.15 ? 1 + speed * 0.08 : 1);
        ctx.fillStyle = starColor(star.warmth, Math.min(1, alpha));
        ctx.beginPath();
        ctx.arc(px, py, radius, 0, Math.PI * 2);
        ctx.fill();

        if (star.z > 0.88 && alpha > 0.55) {
          ctx.fillStyle = starColor(star.warmth, alpha * 0.18);
          ctx.beginPath();
          ctx.arc(px, py, radius * 3.2, 0, Math.PI * 2);
          ctx.fill();
          drawSoftSpike(ctx, px, py, radius, starColor(star.warmth, alpha * 0.45));
        }
      }

      const vx = deep ? cursorPx : w * 0.5;
      const vy = deep ? cursorPy : h * 0.5;
      const vignette = ctx.createRadialGradient(
        vx,
        vy,
        Math.min(w, h) * 0.18,
        w * 0.5,
        h * 0.5,
        Math.max(w, h) * 0.82
      );
      vignette.addColorStop(0, "rgba(0,0,0,0)");
      vignette.addColorStop(0.7, "rgba(0,0,0,0.1)");
      vignette.addColorStop(1, deep ? "rgba(0,0,0,0.62)" : "rgba(0,0,0,0.55)");
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, w, h);
    };

    const loop = (time: number) => {
      if (runningRef.current) draw(time);
      if (!reducedRef.current && runningRef.current) {
        rafRef.current = requestAnimationFrame(loop);
      } else {
        rafRef.current = 0;
      }
    };

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("deviceorientation", onOrient, { passive: true });
    document.addEventListener("visibilitychange", onVis);

    if (reducedRef.current) {
      draw(0);
    } else {
      rafRef.current = requestAnimationFrame(loop);
    }

    return () => {
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("deviceorientation", onOrient);
      document.removeEventListener("visibilitychange", onVis);
      cancelAnimationFrame(rafRef.current);
    };
  }, []);

  return (
    <div className={`space-backdrop pointer-events-none absolute inset-0 ${className}`} aria-hidden>
      <canvas ref={canvasRef} className="space-backdrop-canvas" />
      <div className="space-backdrop-glow" />
    </div>
  );
}
