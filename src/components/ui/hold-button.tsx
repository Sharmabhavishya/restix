"use client";

import { useEffect, useRef, useState, type ComponentProps, type KeyboardEvent, type PointerEvent } from "react";
import { useFormStatus } from "react-dom";
import { buttonClass } from "./button";

const HOLD_MS = 900;

/**
 * For things that can't be undone: press and hold until it fills, then it submits its form. Letting go
 * early does nothing and says what to do. Space and Enter hold too. A screen reader's "activate" can't
 * hold, so there the first one asks and the second, within five seconds, confirms.
 */
export function HoldButton({ children, name, value, variant = "danger", size = "md", className = "", disabled, pendingLabel = "Saving…" }: {
  children: string; name?: string; value?: string; variant?: Parameters<typeof buttonClass>[0]; size?: Parameters<typeof buttonClass>[1]; className?: string; disabled?: boolean; pendingLabel?: string;
} & Pick<ComponentProps<"button">, "disabled">) {
  const { pending, data } = useFormStatus();
  const [held, setHeld] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const submitter = useRef<HTMLButtonElement>(null);
  const timer = useRef(0);
  const hintTimer = useRef(0);
  const byHand = useRef(false); // the click that follows a press is not an assistive "activate"
  const armed = useRef(0);
  useEffect(() => () => { window.clearTimeout(timer.current); window.clearTimeout(hintTimer.current); }, []);

  const say = (text: string, ms: number) => { setHint(text); window.clearTimeout(hintTimer.current); hintTimer.current = window.setTimeout(() => setHint(null), ms); };
  const go = () => {
    setHeld(false); setHint(null);
    try { navigator.vibrate?.(14); } catch { /* not allowed */ }
    const b = submitter.current;
    b?.form?.requestSubmit(b);
  };
  const start = () => {
    byHand.current = true;
    if (pending || disabled) return;
    setHeld(true); setHint(null);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(go, HOLD_MS);
  };
  const stop = () => {
    window.clearTimeout(timer.current);
    if (held) { setHeld(false); say("Hold it down", 1800); }
  };
  const key = (e: KeyboardEvent) => e.key === "Enter" || e.key === " ";
  const mine = pending && (!name || data?.get(name) === value);
  return (
    <>
      <button
        type="button"
        data-held={held}
        disabled={pending || disabled}
        title="Press and hold"
        onPointerDown={(e: PointerEvent) => { if (e.button === 0) start(); }}
        onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => { if (key(e)) { e.preventDefault(); if (!e.repeat) start(); } }}
        onKeyUp={(e) => { if (key(e)) stop(); }}
        onBlur={stop}
        onClick={() => {
          if (byHand.current) { byHand.current = false; return; }
          if (Date.now() - armed.current < 5000) { armed.current = 0; go(); } else { armed.current = Date.now(); say("Activate again to confirm", 5000); }
        }}
        className={buttonClass(variant, size, `hold relative isolate overflow-hidden ${className}`)}
      >
        <span aria-hidden className="hold-fill" style={{ transitionDuration: held ? `${HOLD_MS}ms` : undefined }} />
        <span className={hint && !mine ? "invisible" : ""}>{mine ? pendingLabel : children}</span>
        {hint && !mine && <span role="status" className="absolute inset-0 grid place-items-center">{hint}</span>}
      </button>
      <button ref={submitter} type="submit" name={name} value={value} hidden tabIndex={-1} aria-hidden />
    </>
  );
}
