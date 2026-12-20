"use client";

import { useSyncExternalStore } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { onSoundChange, playTap, setSound, soundOn } from "@/lib/sound";

export function SoundToggle({ className = "" }: { className?: string }) {
  const on = useSyncExternalStore(onSoundChange, soundOn, () => true);
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={(e) => {
        e.stopPropagation();
        const next = !on;
        setSound(next);
        if (next) playTap();
      }}
      className={`inline-flex min-h-11 flex-none touch-manipulation items-center whitespace-nowrap gap-1.5 text-[13px] font-medium ${className}`}
    >
      {on ? <Volume2 className="size-4" aria-hidden /> : <VolumeX className="size-4" aria-hidden />}
      <span>Sound {on ? "on" : "off"}</span>
    </button>
  );
}
