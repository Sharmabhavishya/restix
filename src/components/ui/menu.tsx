"use client";

import Link from "@/components/ui/link";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Check, ChevronDown } from "lucide-react";

/** A small menu that grows out of the button that opened it (up or down, whichever has room). Arrow keys, Home, End and Escape work. */
export function Menu({ label, icon, items }: { label: string; icon?: ReactNode; items: { label: string; href: string; on?: boolean }[] }) {
  const [open, setOpen] = useState<"down" | "up" | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const current = items.find((i) => i.on);
  useEffect(() => {
    if (!open) return;
    (root.current?.querySelector<HTMLElement>('[aria-checked="true"]') ?? root.current?.querySelector<HTMLElement>("[role=menuitemradio]"))?.focus({ preventScroll: true });
    const away = (e: Event) => { if (!root.current?.contains(e.target as Node)) setOpen(null); };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);
  const show = () => {
    const r = button.current!.getBoundingClientRect();
    const need = items.length * 46 + 24;
    setOpen(innerHeight - r.bottom < need && r.top > need ? "up" : "down");
  };
  const onKey = (e: KeyboardEvent) => {
    if (!open) return;
    const all = [...root.current!.querySelectorAll<HTMLElement>("[role=menuitemradio]")];
    const at = all.indexOf(document.activeElement as HTMLElement);
    const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: all.length - 1 }[e.key];
    if (to !== undefined) { e.preventDefault(); all[(to + all.length) % all.length]?.focus(); }
    else if (e.key === "Escape") { e.stopPropagation(); setOpen(null); button.current?.focus(); }
    else if (e.key === "Tab") setOpen(null);
  };
  return (
    <div ref={root} className="relative flex-none" onKeyDown={onKey}>
      <button ref={button} type="button" aria-haspopup="menu" aria-expanded={open !== null} onClick={() => (open ? setOpen(null) : show())}
        className="inline-flex h-11 items-center gap-1.5 rounded-full border border-border bg-surface px-4 text-sm font-medium transition-[border-color,transform] hover:border-control-hover active:scale-95 sm:h-9">
        {icon}<span className="sr-only">{label}: </span>{current?.label ?? label}
        <ChevronDown className={`size-3.5 text-muted transition-transform duration-300 ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && (
        <div role="menu" aria-label={label} data-from={open} className={`pop-menu absolute right-0 z-20 min-w-[14rem] rounded-[18px] border border-border bg-surface p-1.5 shadow-[0_18px_50px_-12px_rgb(0_0_0/0.45)] ${open === "up" ? "bottom-full mb-2" : "top-full mt-2"}`}>
          {items.map((i) => (
            <Link key={i.href} href={i.href} role="menuitemradio" aria-checked={Boolean(i.on)} tabIndex={-1} scroll={false} onClick={() => setOpen(null)}
              className="flex min-h-11 items-center justify-between gap-4 rounded-[12px] px-3 text-[14px] font-medium hover:bg-raised focus-visible:bg-raised focus-visible:outline-none">
              {i.label}{i.on && <Check className="size-4 text-accent-strong" strokeWidth={2.5} aria-hidden />}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
