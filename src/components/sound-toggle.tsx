"use client";

import { useSyncExternalStore } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { onSoundChange, setSound, soundOn } from "@/lib/sound";

export function SoundToggle({ className = "" }: { className?: string }) {
  const on = useSyncExternalStore(onSoundChange, soundOn, () => true);
  return (
    <button
      type="button"
      onClick={(e) => { e.stopPropagation(); setSound(!on); }}
      className={`inline-flex min-h-11 flex-none items-center whitespace-nowrap gap-1.5 text-[13px] font-medium ${className}`}
    >
      {on ? <Volume2 className="size-4" aria-hidden /> : <VolumeX className="size-4" aria-hidden />}
      <span>Sound {on ? "on" : "off"}</span>
    </button>
  );
}
