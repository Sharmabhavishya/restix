"use client";

import { useMemo, useState } from "react";
import { Check, Search } from "lucide-react";
import { daysUntil, countdown, formatDate } from "@/lib/format";
import { CollegeMark } from "./college-mark";
import { EventPhoto } from "./event-photo";

export interface TileEvent { id: string; name: string; startsAt: string; isFixture: boolean; category?: string; photo?: number | null; cover?: number | null; college?: string; wants?: number }

/** Choosing an event by its poster: the next ones first, or type any part of the name or college. Picking one is the answer. */
export function EventTiles({ events, value, onPick, error }: { events: TileEvent[]; value: string; onPick: (id: string) => void; error?: string }) {
  const [q, setQ] = useState("");
  const [all, setAll] = useState(false);
  const found = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const hit = events.filter((e) => words.every((w) => `${e.name} ${e.college ?? ""} ${formatDate(new Date(e.startsAt))}`.toLowerCase().includes(w)));
    // The one already chosen stays in sight.
    return value && !q ? [...hit.filter((e) => e.id === value), ...hit.filter((e) => e.id !== value)] : hit;
  }, [events, q, value]);
  const shown = q || all ? found : found.slice(0, 8);
  return (
    <div>
      <input type="hidden" name="eventId" value={value} />
      <label className="relative block">
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted" />
        <input id="eventId" type="search" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); if (found[0]) onPick(found[0].id); } }}
          aria-label="Event" aria-invalid={error ? true : undefined} aria-describedby={error ? "eventId-error" : undefined} placeholder="Search a fest or a college" autoComplete="off"
          className="h-13 w-full rounded-full border border-border bg-surface pr-5 pl-12 text-[16px] placeholder:text-placeholder focus:border-accent focus:ring-4 focus:ring-accent-track focus:outline-none aria-[invalid=true]:border-negative" />
      </label>
      {error && <p id="eventId-error" role="alert" className="mt-2 text-[13px] font-medium text-negative">{error}</p>}
      <ul aria-label="Events" className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 xl:grid-cols-4">
        {shown.map((e) => {
          const on = e.id === value, at = new Date(e.startsAt);
          return (
            <li key={e.id}>
              <button type="button" aria-pressed={on} onClick={() => onPick(e.id)} className={`poster aspect-[4/5]! rounded-[20px]! p-3! text-left focus-visible:outline-offset-4 ${on ? "ring-[3px] ring-accent ring-offset-2 ring-offset-ground" : ""}`}>
                <span aria-hidden className="absolute inset-0 -z-20"><EventPhoto id={e.id} category={e.category} picked={e.photo} cover={e.cover} sizes="(min-width: 640px) 200px, 46vw" className="poster-img" /></span>
                <span aria-hidden className="poster-shade" />
                <span className="flex items-start justify-between gap-2">
                  <span className="rounded-[10px] bg-white px-2 py-1.5 text-[12px] leading-none font-extrabold text-[#111827]">{formatDate(at).replace(/^\w+, /, "")}</span>
                  {on ? <span className="grid size-7 place-items-center rounded-full bg-accent"><Check className="size-4" strokeWidth={3} aria-hidden /></span> : e.college && <CollegeMark shortName={e.college} onPhoto className="h-8" />}
                </span>
                <span>
                  <span className="line-clamp-3 block font-display text-[19px] leading-[1] font-extrabold tracking-[-0.03em] [overflow-wrap:anywhere]">{e.name}</span>
                  <span className="mt-1 block text-[12px] font-medium text-white/85">{daysUntil(at) <= 14 ? countdown(at) : " "}{(e.wants ?? 0) > 0 ? ` · ${e.wants} looking` : ""}{e.isFixture ? " · sample" : ""}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {found.length === 0 && <p className="py-8 text-center text-[15px] text-muted">No event matches “{q.trim()}”. Add it below.</p>}
      {!q && !all && found.length > 8 && <button type="button" onClick={() => setAll(true)} className="mt-4 h-11 w-full rounded-full bg-raised text-[14px] font-semibold hover:bg-active">Show all {found.length}</button>}
    </div>
  );
}
