"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Glide } from "@/components/ui/glide";
import { playTap } from "@/lib/sound";
import type { TransferPolicy } from "@/lib/listing-rules";

export interface DeskRow {
  id: string;
  side: "selling" | "buying";
  group: "you" | "them" | "done";
  /** What a screen reader hears for the row. */
  label: string;
  who: string;
  faceValuePaise?: number | null;
  transferPolicy?: TransferPolicy;
  face: ReactNode;
  pane: ReactNode;
}

const GROUPS = [["you", "your move"], ["them", "waiting on them"], ["done", "done"]] as const;
const SIDES = [["all", "All"], ["selling", "Selling"], ["buying", "Buying"]] as const;
type Side = (typeof SIDES)[number][0];

/** Stops the page behind from scrolling. */
function holdPage(on: boolean) {
  document.body.style.overflow = on ? "hidden" : "";
}

/**
 * Every conversation in one place: the list on the left, the open one on the right. Switching is
 * instant (they are all here already) and the address follows, so a link or Back lands on the same
 * one. On a phone the list is the page and a conversation slides in over it.
 */
export function Desk({ rows, start }: { rows: DeskRow[]; start: Side }) {
  const params = useSearchParams();
  const asked = params.get("open");
  const [side, setSide] = useState<Side>(start);
  const shown = rows.filter((r) => side === "all" || r.side === side);
  const opened = shown.find((r) => r.id === asked) ?? null;
  // On a wide screen something is always open: what was asked for, else the first that needs you.
  const inOrder = GROUPS.flatMap(([g]) => shown.filter((r) => r.group === g));
  // Remembered from the start, so answering a deal (which moves it down the list) never swaps it for another.
  const [last, setLast] = useState<string | null>(asked ?? inOrder[0]?.id ?? null);
  const current = opened ?? shown.find((r) => r.id === last) ?? inOrder[0] ?? null;
  const pushed = useRef(false);
  const back = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const phone = () => !window.matchMedia("(min-width: 1024px)").matches;

  const go = (id: string | null, push: boolean) => {
    const q = new URLSearchParams(params.toString());
    if (id) q.set("open", id); else q.delete("open");
    const url = `${window.location.pathname}${q.size ? `?${q}` : ""}`;
    if (push) { window.history.pushState(null, "", url); pushed.current = true; } else window.history.replaceState(null, "", url);
  };
  const pick = (id: string) => { playTap(); setLast(id); go(id, phone()); };
  const leave = () => {
    playTap();
    if (pushed.current) { pushed.current = false; window.history.back(); } else go(null, false);
  };

  // The phone's open conversation covers the page, so the page behind holds still and focus moves in and out.
  const openId = opened?.id ?? null;
  useEffect(() => {
    if (!openId || !phone()) return;
    holdPage(true);
    const from = list.current?.querySelector<HTMLElement>(`[data-row="${CSS.escape(openId)}"]`);
    back.current?.focus({ preventScroll: true });
    return () => { holdPage(false); from?.focus({ preventScroll: true }); };
  }, [openId]);

  return (
    <div className="desk">
      <div ref={list} className="desk-list">
        <Glide pill="rounded-full bg-surface shadow-[0_1px_3px_rgb(0_0_0/0.2)]" role="radiogroup" aria-label="Show" className="mb-4 grid flex-none grid-cols-3 rounded-full bg-raised p-1">
          {SIDES.map(([key, label]) => {
            const waiting = rows.filter((r) => r.group === "you" && (key === "all" || r.side === key)).length;
            return (
              <button key={key} type="button" role="radio" aria-checked={side === key} onClick={() => { playTap(); setSide(key); }} className={`flex h-11 items-center justify-center gap-1.5 rounded-full text-[14px] font-semibold transition-colors duration-300 lg:h-9 ${side === key ? "text-ink" : "text-muted hover:text-ink"}`}>
                {label}{waiting > 0 && <span className="num text-[12px] text-accent-strong">{waiting}<span className="sr-only"> need you</span></span>}
              </button>
            );
          })}
        </Glide>
        <Glide pill="rounded-[20px] bg-raised max-lg:hidden" className="desk-scroll">
          {GROUPS.map(([group, title]) => {
            const these = shown.filter((r) => r.group === group);
            return these.length > 0 && (
              <section key={group} aria-label={title} className="mb-5">
                <h2 className="mb-1 flex items-baseline gap-1.5 px-3 text-[13px] font-semibold text-muted">{title} <span className="num font-medium opacity-70">{these.length}</span></h2>
                <ul>
                  {these.map((r) => (
                    <li key={r.id}>
                      <a href={`?open=${r.id}`} role="button" data-row={r.id} aria-current={current?.id === r.id ? "true" : undefined} aria-label={r.label}
                        onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); pick(r.id); }}
                        onKeyDown={(e) => { if (e.key === " ") { e.preventDefault(); pick(r.id); } }}
                        className="desk-row block rounded-[20px] px-3 py-2.5 focus-visible:outline-offset-[-2px]">{r.face}</a>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
          {shown.length === 0 && <p className="px-3 py-8 text-[15px] text-muted">{side === "selling" ? "Nobody has asked about your tickets yet." : "You haven't asked for any tickets yet."}</p>}
        </Glide>
      </div>
      {current && (
        <div className="desk-pane" data-open={Boolean(opened)}>
          <div className="flex h-13 flex-none items-center gap-1 border-b border-rule px-2 lg:hidden">
            <button ref={back} type="button" onClick={leave} className="inline-flex h-11 items-center gap-2 rounded-full px-3 text-[15px] font-semibold"><ArrowLeft className="size-5" aria-hidden /> Inquiries</button>
          </div>
          <div key={current.id} className="pane-in flex min-h-0 flex-1 flex-col">{current.pane}</div>
        </div>
      )}
    </div>
  );
}
