"use client";

import { useEffect, useSyncExternalStore } from "react";

import { holdScore } from "@/lib/audio/score";
import { DEFAULT_LEVELS, getSoundEngine, type SoundState } from "@/lib/dashboard/sound";

const SILENT: SoundState = { enabled: false, levels: DEFAULT_LEVELS, ready: false };
const noopSubscribe = () => () => {};

function useMusic(): SoundState {
  const engine = typeof window === "undefined" ? null : getSoundEngine();
  return useSyncExternalStore(
    engine ? engine.subscribe : noopSubscribe,
    engine ? engine.state : () => SILENT,
    () => SILENT,
  );
}

type Props = {
  className?: string;
  /** Short label for the console bar. */
  compact?: boolean;
};

export default function MusicToggle({ className, compact = false }: Props) {
  const music = useMusic();
  useEffect(() => holdScore(), []);
  const label = music.enabled ? "Music on" : "Music off";
  const pressed = compact ? `bastion-tab bastion-tab-music${music.enabled ? " bastion-tab-on" : ""}` : className;
  return (
    <button
      type="button"
      className={pressed}
      aria-pressed={music.enabled}
      aria-label={label}
      title={label}
      onClick={() => void getSoundEngine().toggle()}
    >
      {compact ? "Music" : label}
    </button>
  );
}
