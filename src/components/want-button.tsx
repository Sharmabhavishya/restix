"use client";

import { useOptimistic, useState, useTransition } from "react";
import { Hand } from "lucide-react";
import { toggleWant } from "@/app/(app)/events/actions";

/**
 * "I want a ticket": one tap to tell sellers you're looking. The count goes up at once and
 * settles when the server answers. Nobody sees who's looking, only how many.
 */
export function WantButton({ eventId, wanted, count, plain = false, solid = false }: { eventId: string; wanted: boolean; count: number; /** Not over a photo. */ plain?: boolean; /** Over a photo, as the main thing to do there. */ solid?: boolean }) {
  const [state, setState] = useState({ wanted, count });
  const [optimistic, setOptimistic] = useOptimistic(state);
  const [error, setError] = useState<string | null>(null);
  const [, start] = useTransition();

  const toggle = () => {
    const next = { wanted: !optimistic.wanted, count: optimistic.count + (optimistic.wanted ? -1 : 1) };
    setError(null);
    start(async () => {
      setOptimistic(next);
      const r = await toggleWant(eventId, next.wanted).catch(() => ({ ok: false, error: "That didn't save. Check your connection." }));
      if (r.ok) setState(next);
      else setError(r.error ?? "That didn't save.");
    });
  };

  return (
    <span className="inline-flex flex-col">
      <button
        type="button"
        onClick={toggle}
        aria-pressed={optimistic.wanted}
        className={`inline-flex items-center gap-1.5 rounded-full font-semibold ${plain || solid ? "h-11 px-5 text-[14px]" : "h-10 px-3.5 text-[13px] sm:h-8"} transition-[background-color,color,transform] duration-200 active:scale-95 ${
          optimistic.wanted ? "bg-sticker text-sticker-ink" : plain ? "bg-[var(--band-strong,var(--color-raised))] text-ink" : solid ? "bg-black/70 text-white ring-1 ring-white/35 ring-inset" : "bg-white/20 text-white hover:bg-white/30"
        }`}
      >
        <Hand className={`size-4 ${optimistic.wanted ? "want-wave" : ""}`} aria-hidden />
        {optimistic.wanted ? "You're looking" : "I want a ticket"}
        {optimistic.count > 0 && <span className="num opacity-80">· {optimistic.count}</span>}
      </button>
      {error && <span role="alert" className="mt-1 text-[12px]">{error}</span>}
    </span>
  );
}
