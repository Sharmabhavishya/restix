"use client";

import { useFormStatus } from "react-dom";
import type { ComponentProps } from "react";
import { Ticket } from "lucide-react";
import { buttonClass } from "./button";

/**
 * A submit button that disables itself while its form is sending, so slow connections can't
 * double-submit. The big ones (size "lg") turn into a progress bar while they wait.
 */
const BAR: Record<NonNullable<Parameters<typeof buttonClass>[0]>, string> = {
  primary: "var(--color-accent)", dark: "var(--color-ink)", secondary: "var(--color-accent)", ghost: "var(--color-accent)", danger: "var(--color-negative)", buy: "var(--color-buy)",
};

export function SubmitButton({
  children,
  pendingLabel,
  variant = "primary",
  size = "md",
  className = "",
  travel = false,
  ...props
}: ComponentProps<"button"> & { pendingLabel?: string; variant?: Parameters<typeof buttonClass>[0]; size?: Parameters<typeof buttonClass>[1]; /** For the big moments: the button keeps its colour and a ticket crosses it while sending. */ travel?: boolean }) {
  const { pending, data } = useFormStatus();
  const mine = pending && (!props.name || data?.get(props.name) === props.value);
  const bar = mine && size === "lg";
  // With several submit buttons on a form, only the one that was pressed shows the spinner.
  return (
    <button
      type="submit"
      {...props}
      disabled={pending || props.disabled}
      aria-disabled={pending || props.disabled}
      style={bar ? ({ "--bar": BAR[variant] } as React.CSSProperties) : props.style}
      className={buttonClass(variant, size, `${bar ? "btn-bar" : ""} ${travel ? "relative overflow-hidden disabled:opacity-100! active:scale-[0.96]" : ""} ${className}`)}
    >
      {bar ? (
        <>
          <span className="btn-bar-track" aria-hidden><span className="btn-bar-fill" />{travel && <Ticket className="ticket-travel absolute top-1/2 left-0 size-3 -translate-y-1/2 text-white" />}</span>
          <span className="btn-bar-label">{pendingLabel ?? "Saving…"}</span>
        </>
      ) : mine ? (
        <>
          {travel ? <Ticket aria-hidden className="ticket-travel absolute left-0 size-5 opacity-50" /> : <span className="size-3.5 animate-spin rounded-full border-2 border-current border-r-transparent" aria-hidden />}
          {pendingLabel ?? "Saving…"}
        </>
      ) : (
        children
      )}
    </button>
  );
}
