"use client";

import { useId, useMemo, useState, type ReactNode } from "react";
import { Check, Globe, GraduationCap, ListChecks, Search, X } from "lucide-react";
import { playTap } from "@/lib/sound";
import { CollegeBadge } from "./college-badge";

// Who can buy, for events (moderators and requests) and for single listings (sellers): the host
// college, everyone, or colleges picked from a searchable wall of logos. Posts plain form fields; the
// server checks everything again.

export interface CollegeOption { id: string; shortName: string; name?: string }

const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Search, tap to add or remove, "select all" and then take some out. `locked` is always in. */
export function CollegePicker({ name, options, chosen, onChange, locked, legendId }: {
  name: string; options: CollegeOption[]; chosen: Set<string>; onChange: (next: Set<string>) => void; locked?: string; legendId: string;
}) {
  const [q, setQ] = useState("");
  const id = useId();
  const found = useMemo(() => options.filter((c) => squash(`${c.shortName} ${c.name ?? ""}`).includes(squash(q))), [options, q]);
  const toggle = (cid: string) => { playTap(); const next = new Set(chosen); if (!next.delete(cid)) next.add(cid); onChange(next); };
  const all = chosen.size === options.length;
  const left = options.filter((c) => !chosen.has(c.id));
  const says = chosen.size === 0 ? "Nobody picked yet"
    : all ? `All ${options.length} colleges`
    : left.length <= 3 ? `Everyone except ${left.map((c) => c.shortName).join(", ")}`
    : `${chosen.size} ${chosen.size === 1 ? "college" : "colleges"} picked`;
  return (
    <div className="wheel-in rounded-[18px] border border-border bg-raised p-3 sm:p-4">
      {[...chosen].map((c) => <input key={c} type="hidden" name={name} value={c} />)}
      <div className="relative">
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-muted" />
        <input id={id} type="search" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); if (found.length === 1) { toggle(found[0].id); setQ(""); } } }}
          aria-label="Search colleges" placeholder="Search colleges" autoComplete="off"
          className="h-12 w-full rounded-full border border-border bg-surface pr-4 pl-11 text-[16px] placeholder:text-placeholder focus:border-accent focus:ring-3 focus:ring-accent-track focus:outline-none" />
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <p role="status" className="text-[14px] font-semibold">{says}</p>
        <span className="flex gap-1.5">
          <button type="button" disabled={all} onClick={() => { playTap(); onChange(new Set(options.map((c) => c.id))); }} className="inline-flex h-11 items-center rounded-full border border-border bg-surface px-3.5 text-[13px] font-semibold hover:border-control-hover disabled:opacity-50 sm:h-9">Select all</button>
          <button type="button" disabled={chosen.size === 0} onClick={() => { playTap(); onChange(new Set()); }} className="inline-flex h-11 items-center rounded-full px-3 text-[13px] font-semibold text-muted hover:text-ink disabled:opacity-50 sm:h-9">Clear</button>
        </span>
      </div>
      <ul aria-labelledby={legendId} className="-mx-1 mt-2 grid max-h-[21rem] grid-cols-2 gap-2 overflow-y-auto overscroll-contain p-1 sm:grid-cols-3">
        {locked && (
          <li className="flex min-h-14 items-center gap-2.5 rounded-[14px] border border-accent bg-accent-soft px-2.5 text-[14px] font-semibold text-accent-ink">
            <CollegeBadge shortName={locked} size="sm" label={false} /><span className="min-w-0 flex-1 leading-tight">{locked}<span className="block text-[12px] font-normal">always in</span></span>
          </li>
        )}
        {found.map((c) => {
          const on = chosen.has(c.id);
          return (
            <li key={c.id}>
              <button type="button" aria-pressed={on} title={c.name} onClick={() => toggle(c.id)}
                className={`chip-pop relative flex min-h-14 w-full items-center gap-2 rounded-[14px] border px-1.5 text-left text-[12.5px] font-semibold tracking-[-0.015em] sm:gap-2.5 sm:px-2.5 sm:text-[14px] sm:tracking-normal transition-[background-color,border-color] ${on ? "border-accent bg-accent-soft text-accent-ink" : "border-border bg-surface hover:border-control-hover"}`}>
                <CollegeBadge shortName={c.shortName} size="sm" label={false} />
                <span className="min-w-0 flex-1 leading-tight [overflow-wrap:anywhere]">{c.shortName}</span>
                {/* On a phone the tick sits on the badge, so long names keep the whole tile. */}
                <span aria-hidden className={`grid size-5 flex-none max-sm:absolute max-sm:-top-1 max-sm:-left-1 ${on ? "" : "max-sm:hidden"} place-items-center rounded-full ${on ? "bg-accent text-white" : "border border-control"}`}>{on && <Check className="size-3" strokeWidth={3.5} />}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {found.length === 0 && <p className="py-5 text-center text-[14px] text-muted">No college matches “{q}”. <button type="button" className="font-semibold text-ink underline" onClick={() => setQ("")}>Clear search</button></p>}
      {chosen.size > 0 && !all && left.length > 3 && (
        <ul aria-label="Picked" className="mt-3 flex flex-wrap gap-1.5">
          {options.filter((c) => chosen.has(c.id)).map((c) => (
            <li key={c.id}><button type="button" onClick={() => toggle(c.id)} className="inline-flex h-9 items-center gap-1 rounded-full bg-accent pr-2 pl-3 text-[13px] font-semibold text-white">{c.shortName}<X className="size-3.5" aria-hidden /><span className="sr-only">, remove</span></button></li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Choice({ name, value, checked, onChange, icon, label, hint }: { name: string; value: string; checked: boolean; onChange: () => void; icon: ReactNode; label: string; hint: string }) {
  return (
    <label className="opt-pop relative flex min-h-[4.5rem] cursor-pointer items-center gap-3 rounded-[16px] border border-border bg-surface p-3.5 transition-[background-color,border-color] hover:border-control-hover has-[:checked]:border-accent has-[:checked]:bg-accent-soft has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-accent-track">
      <input type="radio" name={name} value={value} checked={checked} onChange={onChange} className="sr-only" />
      <span aria-hidden className={`grid size-10 flex-none place-items-center rounded-[12px] ${checked ? "bg-accent text-white" : "bg-raised text-nav"}`}>{icon}</span>
      <span className="min-w-0 text-[15px] leading-tight"><span className="font-semibold">{label}</span><span className="mt-0.5 block text-[13px] text-muted">{hint}</span></span>
    </label>
  );
}

export function EventAudienceField({ ownCollege, colleges, defaultAudience = "college", defaultIds = [], error, onChange }: {
  /** The college running the event; its students are always in. */
  ownCollege: string;
  /** Every other college on ResTix. */
  colleges: CollegeOption[];
  defaultAudience?: string;
  defaultIds?: string[];
  error?: string;
  /** Tells a step-by-step form what's chosen. */
  onChange?: (audience: string, picked: number) => void;
}) {
  const [audience, setAudience] = useState(defaultAudience);
  const [chosen, setChosen] = useState(() => new Set(defaultIds));
  const set = (a: string, c = chosen) => { playTap(); setAudience(a); onChange?.(a, c.size); };
  return (
    <fieldset aria-describedby={error ? "audience-error" : undefined}>
      <legend id="audience-legend" className="mb-1 text-[17px] font-semibold">Who can buy tickets</legend>
      <p className="mb-3 text-[14px] text-muted">Whoever can see the event can also sell their spare for it.</p>
      <div className="grid gap-2 sm:grid-cols-3">
        <Choice name="audience" value="college" checked={audience === "college"} onChange={() => set("college")} icon={<GraduationCap className="size-5" />} label={`Only ${ownCollege}`} hint="Students of the college running it" />
        <Choice name="audience" value="all" checked={audience === "all"} onChange={() => set("all")} icon={<Globe className="size-5" />} label="Every college" hint={`All ${colleges.length + 1} on ResTix`} />
        <Choice name="audience" value="selected" checked={audience === "selected"} onChange={() => set("selected")} icon={<ListChecks className="size-5" />} label="Colleges I choose" hint="Pick some, or all except a few" />
      </div>
      {audience === "selected" && <div className="mt-3"><CollegePicker name="audienceCollege" options={colleges} chosen={chosen} locked={ownCollege} legendId="audience-legend" onChange={(c) => { setChosen(c); onChange?.(audience, c.size); }} /></div>}
      {error && <p id="audience-error" role="alert" className="mt-2 text-[13px] font-medium text-negative">{error}</p>}
    </fieldset>
  );
}

export function ListingBuyersField({ options, defaultScope = "any", defaultIds = [], error }: {
  /** Colleges whose students can see the event. With one or none there is nothing to choose. */
  options: CollegeOption[];
  defaultScope?: string;
  defaultIds?: string[];
  error?: string;
}) {
  const [scope, setScope] = useState(defaultScope);
  const [chosen, setChosen] = useState(() => new Set(defaultIds));
  if (options.length < 2) return null;
  return (
    <fieldset aria-describedby={error ? "buyers-error" : undefined}>
      <legend id="buyers-legend" className="mb-2 text-[15px] font-semibold">Who can buy</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        <Choice name="buyerScope" value="any" checked={scope === "any"} onChange={() => { playTap(); setScope("any"); }} icon={<Globe className="size-5" />} label="Anyone who sees the event" hint={`Students from ${options.length} colleges`} />
        <Choice name="buyerScope" value="only" checked={scope === "only"} onChange={() => { playTap(); setScope("only"); }} icon={<ListChecks className="size-5" />} label="Colleges I choose" hint="Nobody else sees this ticket" />
      </div>
      {scope === "only" && <div className="mt-3"><CollegePicker name="buyerCollege" options={options} chosen={chosen} onChange={setChosen} legendId="buyers-legend" /></div>}
      {error && <p id="buyers-error" role="alert" className="mt-2 text-[13px] font-medium text-negative">{error}</p>}
    </fieldset>
  );
}
