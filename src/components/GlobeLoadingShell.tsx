import SpaceBackdrop from "@/components/SpaceBackdrop";

/** Lightweight boot placeholder — same palette as the live globe chrome. */
export default function GlobeLoadingShell() {
  return (
    <div className="absolute inset-0 bg-[rgba(2,4,8,0.92)]">
      <SpaceBackdrop />
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
        <div
          className="h-9 w-9 animate-pulse rounded-full border border-[var(--accent)]/25 bg-[var(--accent)]/5"
          aria-hidden
        />
        <span className="hud-label animate-pulse text-[var(--accent-dim)]">Loading globe…</span>
      </div>
    </div>
  );
}
