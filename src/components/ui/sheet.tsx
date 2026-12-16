"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

/** A bottom sheet on phones, a centred card on larger screens. The browser's own dialog: focus stays in, Escape and a tap outside close it. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      // It grows out of the button that opened it (wide screens; on a phone it slides up from the edge).
      const from = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement.getBoundingClientRect() : null;
      d.showModal();
      const at = { x: d.offsetLeft, y: d.offsetTop };
      d.style.transformOrigin = from ? `${from.left + from.width / 2 - at.x}px ${from.top + from.height / 2 - at.y}px` : "";
    }
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} aria-label={title} onClose={onClose} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      className="sheet m-0 mt-auto w-full max-w-none rounded-t-[28px] border border-border bg-surface p-0 text-ink sm:m-auto sm:max-w-[26rem] sm:rounded-[28px]">
      {open && (
        <div className="px-5 pt-4 pb-7 sm:px-7 sm:pt-6">
          <div className="mb-4 flex items-center justify-between gap-4">
            <h2 className="font-display text-[24px] leading-tight font-extrabold tracking-[-0.03em]">{title}</h2>
            <button type="button" onClick={onClose} className="-mr-2 grid size-11 flex-none place-items-center rounded-full text-muted hover:bg-raised hover:text-ink"><X className="size-5" aria-hidden /><span className="sr-only">Close</span></button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}
